from app.config import get_settings
from app.services import rag_ingest


def test_ingestion_uses_cpu_embedding_and_closes_qdrant(monkeypatch, tmp_path):
    calls = {}

    class FakeClient:
        def __init__(self, **kwargs):
            calls["client"] = kwargs

        def close(self):
            calls["closed"] = True

    class FakeStorageContext:
        @staticmethod
        def from_defaults(**kwargs):
            return kwargs

    class FakeReader:
        def __init__(self, **kwargs):
            calls["reader"] = kwargs

        def load_data(self):
            return [object()]

    class FakeEmbedding:
        def __init__(self, **kwargs):
            calls["embedding"] = kwargs

    class FakeIndex:
        @staticmethod
        def from_documents(documents, **kwargs):
            calls["documents"] = documents
            calls["index"] = kwargs

    monkeypatch.setattr(rag_ingest, "QdrantClient", FakeClient)
    monkeypatch.setattr(rag_ingest, "QdrantVectorStore", lambda **kwargs: kwargs)
    monkeypatch.setattr(rag_ingest, "StorageContext", FakeStorageContext)
    monkeypatch.setattr(rag_ingest, "SimpleDirectoryReader", FakeReader)
    monkeypatch.setattr(rag_ingest, "DoclingReader", lambda: object())
    monkeypatch.setattr(rag_ingest, "HuggingFaceEmbedding", FakeEmbedding)
    monkeypatch.setattr(rag_ingest, "MarkdownNodeParser", lambda: object())
    monkeypatch.setattr(rag_ingest, "VectorStoreIndex", FakeIndex)

    count = rag_ingest.ingest_directory(tmp_path, get_settings())

    assert count == 1
    assert calls["embedding"]["device"] == "cpu"
    assert calls["closed"]
