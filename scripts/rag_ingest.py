import os
from pathlib import Path
from llama_index.embeddings.huggingface import HuggingFaceEmbedding
from llama_index.vector_stores.qdrant import QdrantVectorStore
from llama_index.core import VectorStoreIndex, StorageContext, SimpleDirectoryReader
from llama_index.readers.docling import DoclingReader
from llama_index.core.node_parser import MarkdownNodeParser
from qdrant_client import QdrantClient


def extract_metadata(file_path: str) -> dict:
    file_name = os.path.basename(file_path)  # ex: "tomato_disease1.pdf"
    name_no_ext = os.path.splitext(file_name)[0]
    parts = name_no_ext.split("_")
    
    return {
        "plant": parts[0] if len(parts) > 0 else "unknown",
        "disease": parts[1] if len(parts) > 1 else "unknown",
        "source_fichier": file_name
    }


embedding_model = HuggingFaceEmbedding(model_name="BAAI/bge-m3")

client = QdrantClient("http://localhost:6333")
vector_store = QdrantVectorStore(
    collection_name="plant_disease_collection",
    client=client,
)
storage_context = StorageContext.from_defaults(vector_store=vector_store)

reader = SimpleDirectoryReader(
    input_dir=Path(__file__).resolve().parent.parent / "documents",
    recursive=True, 
    required_exts=[".pdf"],
    file_extractor={".pdf": DoclingReader()},
    file_metadata=extract_metadata
)

parser = MarkdownNodeParser()

documents = reader.load_data()

index = VectorStoreIndex.from_documents(
    documents,
    storage_context=storage_context,
    embed_model=embedding_model,
    transformations=[parser],
    show_progress=True
)

print("Vectorisation et sauvegarde terminées !")


