import logging
import uuid
from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlencode

import jwt
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import HTMLResponse, RedirectResponse, Response
from fastapi.templating import Jinja2Templates
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from ..config import get_settings
from ..db import get_db
from ..models import RefreshToken, Scan, User
from ..schemas import AdminPasswordResetRequest, RegisterRequest
from ..security import decode_access_token, hash_password, issue_access_token, verify_password
from ..services.rag_ingest import ingest_directory

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/admin", tags=["admin"])
templates = Jinja2Templates(directory=str(Path(__file__).resolve().parents[1] / "templates"))
ADMIN_COOKIE = "florascan_admin"


def _admin_from_cookie(request: Request, db: Session) -> User | None:
    token = request.cookies.get(ADMIN_COOKIE)
    if not token:
        return None
    try:
        claims = decode_access_token(token)
        user_id = uuid.UUID(claims["sub"])
    except (TypeError, ValueError, jwt.InvalidTokenError):
        return None
    user = db.get(User, user_id)
    if not user or user.deleted_at or not user.is_admin:
        return None
    return user


def require_admin(request: Request, db: Session = Depends(get_db)) -> User:
    user = _admin_from_cookie(request, db)
    if user is None:
        raise HTTPException(status_code=401, detail="Administrator authentication required")
    return user


def _check_same_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    expected_origin = str(request.base_url).rstrip("/")
    if not origin or origin != expected_origin:
        raise HTTPException(status_code=403, detail="Invalid request origin")


def _render_login(request: Request, message: str | None = None, status_code: int = 200) -> HTMLResponse:
    return templates.TemplateResponse(
        request=request,
        name="admin_login.html",
        context={"message": message},
        status_code=status_code,
        headers={"Cache-Control": "no-store"},
    )


def _render_dashboard(
    request: Request,
    db: Session,
    admin: User,
    *,
    message: str | None = None,
    status_code: int = 200,
) -> HTMLResponse:
    active_users = User.deleted_at.is_(None)
    stats = {
        "users": db.scalar(select(func.count(User.id)).where(active_users)) or 0,
        "verified": db.scalar(select(func.count(User.id)).where(active_users, User.email_verified.is_(True))) or 0,
        "admins": db.scalar(select(func.count(User.id)).where(active_users, User.is_admin.is_(True))) or 0,
        "scans": db.scalar(select(func.count(Scan.id))) or 0,
    }
    users = db.scalars(select(User).where(active_users).order_by(User.created_at.desc()).limit(100)).all()
    settings = get_settings()
    return templates.TemplateResponse(
        request=request,
        name="admin.html",
        context={
            "admin": admin,
            "message": message,
            "stats": stats,
            "users": users,
            "collection": settings.rag_qdrant_collection,
            "embedding_model": settings.rag_embedding_model,
            "max_upload_mb": settings.max_upload_mb,
        },
        status_code=status_code,
        headers={"Cache-Control": "no-store"},
    )


def _redirect(message: str) -> RedirectResponse:
    return RedirectResponse(
        url=f"/admin/?{urlencode({'message': message})}",
        status_code=303,
    )


@router.get("/", response_class=HTMLResponse)
def dashboard(request: Request, db: Session = Depends(get_db)) -> HTMLResponse:
    admin = _admin_from_cookie(request, db)
    if admin is None:
        return _render_login(request)
    return _render_dashboard(request, db, admin, message=request.query_params.get("message"))


@router.post("/login", response_class=HTMLResponse)
def login(
    request: Request,
    email: str = Form(),
    password: str = Form(),
    db: Session = Depends(get_db),
) -> Response:
    _check_same_origin(request)
    user = db.scalar(
        select(User).where(
            User.email == email.strip().lower(),
            User.deleted_at.is_(None),
        )
    )
    valid_password = verify_password(password, user.password_hash if user else None)
    if not user or not user.is_admin or not valid_password:
        return _render_login(request, "Invalid administrator email or password.", status_code=401)

    token, expires_in = issue_access_token(user.id)
    response = RedirectResponse(url="/admin/", status_code=303)
    settings = get_settings()
    response.set_cookie(
        ADMIN_COOKIE,
        token,
        httponly=True,
        secure=settings.env == "production",
        samesite="strict",
        path="/admin",
        max_age=expires_in,
    )
    return response


@router.post("/logout", dependencies=[Depends(require_admin)])
def logout(request: Request) -> RedirectResponse:
    _check_same_origin(request)
    response = RedirectResponse(url="/admin/", status_code=303)
    response.delete_cookie(
        ADMIN_COOKIE,
        httponly=True,
        secure=get_settings().env == "production",
        samesite="strict",
        path="/admin",
    )
    return response


@router.post("/users/create", response_class=HTMLResponse)
def create_user(
    request: Request,
    payload: RegisterRequest = Form(),
    is_admin: bool = Form(default=False),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    _check_same_origin(request)
    email = str(payload.email).strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        return _render_dashboard(request, db, admin, message="That email address is already in use.", status_code=409)
    user = User(
        email=email,
        display_name=payload.display_name.strip() if payload.display_name else None,
        email_verified=True,
        password_hash=hash_password(payload.password),
        is_admin=is_admin,
    )
    db.add(user)
    db.commit()
    return _redirect("User created.")


@router.post("/users/{user_id}/password", response_class=HTMLResponse)
def reset_user_password(
    user_id: uuid.UUID,
    request: Request,
    payload: AdminPasswordResetRequest = Form(),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    _check_same_origin(request)
    user = db.get(User, user_id)
    if not user or user.deleted_at:
        return _render_dashboard(request, db, admin, message="Active user not found.", status_code=404)
    user.password_hash = hash_password(payload.password)
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id,
        RefreshToken.revoked_at.is_(None),
    ).update({RefreshToken.revoked_at: func.now()}, synchronize_session=False)
    db.commit()
    return _redirect("Password reset; existing refresh sessions were revoked.")


@router.post("/users/{user_id}/role", response_class=HTMLResponse)
def update_user_role(
    user_id: uuid.UUID,
    request: Request,
    is_admin: bool = Form(default=False),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    _check_same_origin(request)
    user = db.get(User, user_id)
    if not user or user.deleted_at:
        return _render_dashboard(request, db, admin, message="Active user not found.", status_code=404)
    if user.id == admin.id and not is_admin:
        return _render_dashboard(
            request, db, admin, message="You cannot remove your own administrator role.", status_code=409
        )
    active_admins = (
        db.scalar(select(func.count(User.id)).where(User.deleted_at.is_(None), User.is_admin.is_(True))) or 0
    )
    if user.is_admin and not is_admin and active_admins <= 1:
        return _render_dashboard(
            request, db, admin, message="At least one administrator account must remain.", status_code=409
        )
    user.is_admin = is_admin
    db.commit()
    return _redirect("Administrator role updated.")


@router.post("/users/{user_id}/delete", response_class=HTMLResponse)
def delete_user(
    user_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    _check_same_origin(request)
    user = db.get(User, user_id)
    if not user or user.deleted_at:
        return _render_dashboard(request, db, admin, message="Active user not found.", status_code=404)
    if user.id == admin.id:
        return _render_dashboard(request, db, admin, message="You cannot delete your own account.", status_code=409)
    active_admins = (
        db.scalar(select(func.count(User.id)).where(User.deleted_at.is_(None), User.is_admin.is_(True))) or 0
    )
    if user.is_admin and active_admins <= 1:
        return _render_dashboard(
            request, db, admin, message="At least one administrator account must remain.", status_code=409
        )
    user.deleted_at = datetime.now(UTC)
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id,
        RefreshToken.revoked_at.is_(None),
    ).update({RefreshToken.revoked_at: func.now()}, synchronize_session=False)
    db.commit()
    return _redirect("User disabled; scan history was retained.")


@router.post("/rag/documents", response_class=HTMLResponse)
async def upload_rag_document(
    request: Request,
    document: UploadFile = File(),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Response:
    _check_same_origin(request)
    filename = Path((document.filename or "").replace("\\", "/")).name.strip()
    if not filename or Path(filename).suffix.lower() != ".pdf":
        return _render_dashboard(request, db, admin, message="Upload a PDF document.", status_code=400)

    settings = get_settings()
    content = await document.read(settings.max_upload_mb * 1024 * 1024 + 1)
    await document.close()
    if len(content) > settings.max_upload_mb * 1024 * 1024:
        return _render_dashboard(
            request,
            db,
            admin,
            message=f"File exceeds the {settings.max_upload_mb} MB upload limit.",
            status_code=413,
        )
    if not content:
        return _render_dashboard(request, db, admin, message="The uploaded file is empty.", status_code=400)

    with TemporaryDirectory(prefix="plant-rag-") as temp_dir:
        upload_path = Path(temp_dir) / filename
        upload_path.write_bytes(content)
        try:
            document_count = await run_in_threadpool(ingest_directory, Path(temp_dir), settings)
        except (OSError, ValueError):
            logger.exception("RAG document ingestion failed")
            raise
    return _redirect(f"Added {document_count} parsed document(s) to the Qdrant collection.")
