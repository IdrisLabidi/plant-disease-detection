import json
import re
from http.cookies import SimpleCookie

from fastapi import HTTPException, Request
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.routers.auth import logout, refresh, register
from app.schemas import RegisterRequest


def test_register_login_and_generic_login_error():
    with TestClient(app) as client:
        registered = client.post(
            "/auth/register",
            json={"email": "auth@example.com", "password": "StrongPassword!42"},
        )
        assert registered.status_code == 201
        token = registered.json()["access_token"]
        assert client.get("/me", headers={"Authorization": f"Bearer {token}"}).status_code == 200

        wrong_password = client.post(
            "/auth/login",
            json={"email": "auth@example.com", "password": "wrong-password"},
        )
        unknown_email = client.post(
            "/auth/login",
            json={"email": "unknown@example.com", "password": "wrong-password"},
        )
        assert wrong_password.status_code == unknown_email.status_code == 401
        assert wrong_password.json() == unknown_email.json()


def test_profile_update_and_avatar_lifecycle(tmp_path):
    import base64
    from io import BytesIO

    from PIL import Image

    from app.storage import LocalScanStorage

    with TestClient(app) as client:
        app.state.storage = LocalScanStorage(str(tmp_path))
        registered = client.post(
            "/auth/register",
            json={"email": "profile@example.com", "password": "StrongPassword!42"},
        )
        token = registered.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        updated = client.patch("/me", json={"display_name": "Leaf Keeper"}, headers=headers)
        assert updated.status_code == 200
        assert updated.json()["display_name"] == "Leaf Keeper"
        assert updated.json()["avatar_url"] is None
        assert updated.json()["has_password"] is True

        image = BytesIO()
        Image.new("RGB", (8, 8), "green").save(image, format="JPEG")
        invalid_image = client.post(
            "/me/avatar",
            json={"image_base64": "not-base64"},
            headers=headers,
        )
        assert invalid_image.status_code == 400

        uploaded = client.post(
            "/me/avatar",
            json={"image_base64": base64.b64encode(image.getvalue()).decode()},
            headers=headers,
        )
        assert uploaded.status_code == 200
        assert uploaded.json()["avatar_url"].startswith("/me/avatar?v=")
        avatar_response = client.get("/me/avatar", headers=headers)
        assert avatar_response.status_code == 200, avatar_response.text
        assert avatar_response.headers["content-type"] == "image/jpeg"
        assert client.get("/me/avatar").status_code == 401

        removed = client.delete("/me/avatar", headers=headers)
        assert removed.status_code == 200
        assert removed.json()["avatar_url"] is None
        assert client.get("/me/avatar", headers=headers).status_code == 404


def test_refresh_rotation_and_reuse_revokes_family():
    with TestClient(app) as client:
        response = client.post(
            "/auth/register",
            json={"email": "rotation@example.com", "password": "StrongPassword!42"},
        )
        original = response.json()["refresh_token"]
        rotated = client.post("/auth/refresh", json={"refresh_token": original})
        assert rotated.status_code == 200
        replacement = rotated.json()["refresh_token"]

        reused = client.post("/auth/refresh", json={"refresh_token": original})
        assert reused.status_code == 401
        assert client.post("/auth/refresh", json={"refresh_token": replacement}).status_code == 401


def test_email_verification_token_is_single_use(capsys):
    with TestClient(app) as client:
        response = client.post(
            "/auth/register",
            json={"email": "verify@example.com", "password": "StrongPassword!42"},
        )
        assert response.status_code == 201
        token = re.search(r"Use this token: ([A-Za-z0-9_-]+)", capsys.readouterr().out).group(1)
        assert client.post("/auth/email/verify", json={"token": token}).status_code == 200
        assert client.post("/auth/email/verify", json={"token": token}).status_code == 400


def test_web_refresh_cookie_rotation_logout_and_origin_check():
    def request(headers: dict[str, str]) -> Request:
        scope = {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": "POST",
            "scheme": "http",
            "path": "/auth/refresh",
            "raw_path": b"/auth/refresh",
            "query_string": b"",
            "headers": [(key.lower().encode(), value.encode()) for key, value in headers.items()],
            "server": ("testserver", 80),
            "client": ("testclient", 1234),
            "root_path": "",
        }
        return Request(scope)

    headers = {"Origin": "http://localhost:8081", "X-Client-Platform": "web"}
    with SessionLocal() as db:
        registered = register(
            RegisterRequest(email="web-cookie@example.com", password="StrongPassword!42"),
            request(headers),
            db,
        )
        assert registered.status_code == 201
        assert "refresh_token" not in json.loads(registered.body)
        cookie = SimpleCookie()
        cookie.load(registered.headers["set-cookie"])
        original = cookie["florascan_refresh"].value
        assert cookie["florascan_refresh"]["httponly"]

        rotated = refresh(request({**headers, "Cookie": f"florascan_refresh={original}"}), None, db)
        assert "refresh_token" not in json.loads(rotated.body)
        replacement_cookie = SimpleCookie()
        replacement_cookie.load(rotated.headers["set-cookie"])
        replacement = replacement_cookie["florascan_refresh"].value
        assert replacement != original

        try:
            refresh(
                request({"Origin": "https://attacker.example", "X-Client-Platform": "web"}),
                None,
                db,
            )
            raise AssertionError("Unexpected origin was accepted")
        except HTTPException as error:
            assert error.status_code == 403

        logged_out = logout(request({**headers, "Cookie": f"florascan_refresh={replacement}"}), None, db)
        assert logged_out.status_code == 204
        assert "Max-Age=0" in logged_out.headers["set-cookie"]
