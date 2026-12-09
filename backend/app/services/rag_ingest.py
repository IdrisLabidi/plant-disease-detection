from pathlib import Path

from llama_index.core import SimpleDirectoryReader, StorageContext, VectorStoreIndex
from llama_index.core.node_parser import MarkdownNodeParser
from llama_index.embeddings.huggingface import HuggingFaceEmbedding
from llama_index.readers.docling import DoclingReader
from llama_index.vector_stores.qdrant import QdrantVectorStore
from qdrant_client import QdrantClient

from ..config import Settings, get_settings


def extract_metadata(file_path: str) -> dict[str, str]:
    file_name = Path(file_path).name
    parts = Path(file_name).stem.split("_")
    return {
        "plant": parts[0] if parts else "unknown",
        "disease": parts[1] if len(parts) > 1 else "unknown",
        "source_fichier": file_name,
    }


def ingest_directory(input_dir: Path, settings: Settings | None = None) -> int:
    settings = settings or get_settings()
    client = QdrantClient(url=settings.rag_qdrant_url)
    try:
        vector_store = QdrantVectorStore(
            collection_name=settings.rag_qdrant_collection,
            client=client,
        )
        storage_context = StorageContext.from_defaults(vector_store=vector_store)
        reader = SimpleDirectoryReader(
            input_dir=input_dir,
            recursive=True,
            required_exts=[".pdf"],
            file_extractor={".pdf": DoclingReader()},
            file_metadata=extract_metadata,
        )
        documents = reader.load_data()
        if not documents:
            raise ValueError(f"No PDF documents were found in {input_dir}")

        VectorStoreIndex.from_documents(
            documents,
            storage_context=storage_context,
            embed_model=HuggingFaceEmbedding(
                model_name=settings.rag_embedding_model,
                device="cpu",
            ),
            transformations=[MarkdownNodeParser()],
            show_progress=True,
        )
        return len(documents)
    finally:
        client.close()
