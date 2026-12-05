from unittest.mock import Mock

from fastapi import FastAPI
from fastapi.testclient import TestClient
from llama_index.core.schema import NodeWithScore, TextNode
from llama_index.core.vector_stores import FilterCondition

from app.config import Settings
from app.routers.chat import router
from app.schemas import ChatRequest, ChatResponse
from app.services.rag_chat import RagChatService


class StubChatService:
    async def chat(self, request: ChatRequest) -> ChatResponse:
        return ChatResponse(response=request.message, sources=[])

    async def stream(self, request: ChatRequest):
        yield 'event: token\ndata: {"delta":"bonjour"}\n\n'
        yield 'event: sources\ndata: {"sources":[]}\n\n'
        yield "event: done\ndata: {}\n\n"


def make_client(service):
    app = FastAPI()
    app.state.rag_chat_service = service
    app.include_router(router)
    return TestClient(app)


def test_chat_endpoint_returns_response_and_sources():
    with make_client(StubChatService()) as client:
        response = client.post(
            "/chat",
            json={"session_id": "session-1", "message": "Que faire ?"},
        )

    assert response.status_code == 200
    assert response.json() == {"response": "Que faire ?", "sources": []}


def test_stream_endpoint_returns_server_sent_events():
    with make_client(StubChatService()) as client:
        response = client.post(
            "/chat/stream",
            json={"session_id": "session-1", "message": "Que faire ?"},
        )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    assert 'event: token\ndata: {"delta":"bonjour"}' in response.text
    assert "event: sources" in response.text
    assert "event: done" in response.text


def test_session_memory_is_isolated_and_plant_filter_supports_existing_metadata():
    service = RagChatService(
        index=Mock(),
        llm=Mock(),
        qdrant_client=Mock(),
        top_k=5,
        memory_token_limit=1000,
    )

    first_memory = service._memory_for("session-1")
    assert service._memory_for("session-1") is first_memory
    assert service._memory_for("session-2") is not first_memory

    filters = service._metadata_filters("tomato")
    assert filters is not None
    assert filters.condition == FilterCondition.OR
    assert {
        (item.key, item.value)
        for item in filters.filters
    } == {
        (key, value)
        for key in ("plante", "plant")
        for value in ("tomato", "Tomato")
    }


def test_sources_include_filename_and_normalize_legacy_plant_metadata():
    source = NodeWithScore(
        node=TextNode(
            text="Treat the disease by removing affected leaves.",
            metadata={"source_fichier": "tomato_blight.pdf", "plant": "tomato"},
        ),
        score=0.9,
    )

    [result] = RagChatService._sources([source])

    assert result.source_fichier == "tomato_blight.pdf"
    assert result.plante == "tomato"
    assert result.metadata["plante"] == "tomato"
    assert result.content == "Treat the disease by removing affected leaves."


def test_ollama_context_window_uses_configured_limit():
    settings = Settings(
        DATABASE_URL="sqlite:///./test.db",
        SECRET_KEY="test-secret",
        ollama_base_url="http://localhost:11434",
        ollama_model="llama3.2:3b",
        ollama_context_window=4096,
    )

    llm = RagChatService._ollama_llm(settings)

    assert llm.context_window == 4096
