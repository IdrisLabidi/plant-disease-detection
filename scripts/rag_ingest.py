import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1] / "backend"
sys.path.insert(0, str(BACKEND_DIR))

from app.services.rag_ingest import ingest_directory


if __name__ == "__main__":
    documents_dir = Path(__file__).resolve().parents[1] / "documents"
    ingested = ingest_directory(documents_dir)
    print(f"Vectorisation et sauvegarde terminées ! ({ingested} document(s))")


