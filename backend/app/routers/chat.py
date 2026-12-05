from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse

from ..schemas import ChatRequest, ChatResponse
from ..services.rag_chat import RagChatService

router = APIRouter(tags=["chat"])


def _service(request: Request) -> RagChatService:
    service = getattr(request.app.state, "rag_chat_service", None)
    if service is None:
        raise HTTPException(
            status_code=503,
            detail="RAG chat is unavailable. Configure OLLAMA_BASE_URL and the Qdrant collection.",
        )
    return service


@router.post("/chat", response_model=ChatResponse)
async def chat(body: ChatRequest, request: Request) -> ChatResponse:
    return await _service(request).chat(body)


@router.post("/chat/stream")
async def chat_stream(body: ChatRequest, request: Request) -> StreamingResponse:
    return StreamingResponse(
        _service(request).stream(body),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
