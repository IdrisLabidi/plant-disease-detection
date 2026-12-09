import uuid

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import RefreshToken, User

ORIGIN = "http://testserver"


def _register_admin(client: TestClient, email: str) -> str:
    response = client.post(
        "/auth/register",
        json={"email": email, "password": "StrongPassword!42"},
    )
    assert response.status_code == 201
    user_id = response.json()["user"]["id"]
    with SessionLocal() as db:
        user = db.get(User, uuid.UUID(user_id))
        assert user is not None
        user.is_admin = True
        db.commit()
    return user_id


def test_admin_panel_user_management_and_protected_access():
    with TestClient(app) as client:
        admin_id = _register_admin(client, "admin-panel@example.com")
        unauthorized = client.post(
            "/admin/users/create",
            data={
                "email": "blocked@example.com",
                "password": "StrongPassword!42",
            },
            headers={"Origin": ORIGIN},
        )
        assert unauthorized.status_code == 401

        login = client.post(
            "/admin/login",
            data={"email": "admin-panel@example.com", "password": "StrongPassword!42"},
            headers={"Origin": ORIGIN},
            follow_redirects=False,
        )
        assert login.status_code == 303
        assert "florascan_admin" in client.cookies
        assert client.cookies.get("florascan_admin")

        dashboard = client.get("/admin/")
        assert dashboard.status_code == 200
        assert "Application dashboard" in dashboard.text
        assert "Plant scans" in dashboard.text
        assert 'id="rag-upload-progress"' in dashboard.text
        assert "Uploading and indexing the document" in dashboard.text

        created = client.post(
            "/admin/users/create",
            data={
                "email": "managed@example.com",
                "display_name": "Managed User",
                "password": "InitialPassword!42",
            },
            headers={"Origin": ORIGIN},
        )
        assert created.status_code == 200
        assert "User created." in created.text
        with SessionLocal() as db:
            user = db.query(User).filter_by(email="managed@example.com").one()
            user_id = user.id
            assert user.email_verified
            assert not user.is_admin

        initial_login = client.post(
            "/auth/login",
            json={"email": "managed@example.com", "password": "InitialPassword!42"},
        )
        assert initial_login.status_code == 200
        reset = client.post(
            f"/admin/users/{user_id}/password",
            data={"password": "ChangedPassword!42"},
            headers={"Origin": ORIGIN},
        )
        assert reset.status_code == 200
        with SessionLocal() as db:
            tokens = db.query(RefreshToken).filter_by(user_id=user_id).all()
            assert tokens and all(token.revoked_at is not None for token in tokens)
        assert (
            client.post(
                "/auth/login",
                json={"email": "managed@example.com", "password": "ChangedPassword!42"},
            ).status_code
            == 200
        )

        deleted = client.post(
            f"/admin/users/{user_id}/delete",
            headers={"Origin": ORIGIN},
        )
        assert deleted.status_code == 200
        with SessionLocal() as db:
            user = db.get(User, user_id)
            assert user is not None and user.deleted_at is not None
            tokens = db.query(RefreshToken).filter_by(user_id=user_id).all()
            assert all(token.revoked_at is not None for token in tokens)

        self_delete = client.post(
            f"/admin/users/{admin_id}/delete",
            headers={"Origin": ORIGIN},
        )
        assert self_delete.status_code == 409


def test_admin_login_rejects_cross_origin_and_rag_upload_uses_configured_ingester(monkeypatch):
    with TestClient(app) as client:
        _register_admin(client, "rag-admin@example.com")
        rejected = client.post(
            "/admin/login",
            data={"email": "rag-admin@example.com", "password": "StrongPassword!42"},
            headers={"Origin": "https://attacker.example"},
            follow_redirects=False,
        )
        assert rejected.status_code == 403
        assert client.cookies.get("florascan_admin") is None

        login = client.post(
            "/admin/login",
            data={"email": "rag-admin@example.com", "password": "StrongPassword!42"},
            headers={"Origin": ORIGIN},
            follow_redirects=False,
        )
        assert login.status_code == 303

        def fake_ingest(directory, settings):
            assert settings.rag_qdrant_collection
            files = list(directory.glob("*.pdf"))
            assert len(files) == 1
            assert files[0].name == "reference.pdf"
            assert files[0].read_bytes() == b"%PDF-1.7 test"
            return 1

        monkeypatch.setattr("app.routers.admin.ingest_directory", fake_ingest)
        uploaded = client.post(
            "/admin/rag/documents",
            files={"document": ("../../reference.pdf", b"%PDF-1.7 test", "application/pdf")},
            headers={"Origin": ORIGIN},
        )
        assert uploaded.status_code == 200
        assert "Added 1 parsed document(s)" in uploaded.text


def test_admin_role_protection_keeps_last_admin():
    with TestClient(app) as client:
        admin_id = _register_admin(client, "only-admin@example.com")
        client.post(
            "/admin/login",
            data={"email": "only-admin@example.com", "password": "StrongPassword!42"},
            headers={"Origin": ORIGIN},
            follow_redirects=False,
        )
        with SessionLocal() as db:
            regular = User(
                email="regular-user@example.com",
                email_verified=True,
                password_hash="not-used",
            )
            db.add(regular)
            db.commit()
            regular_id = regular.id

        demote = client.post(
            f"/admin/users/{admin_id}/role",
            data={},
            headers={"Origin": ORIGIN},
        )
        assert demote.status_code == 409
        delete = client.post(
            f"/admin/users/{admin_id}/delete",
            headers={"Origin": ORIGIN},
        )
        assert delete.status_code == 409

        promote = client.post(
            f"/admin/users/{regular_id}/role",
            data={"is_admin": "true"},
            headers={"Origin": ORIGIN},
        )
        assert promote.status_code == 200
