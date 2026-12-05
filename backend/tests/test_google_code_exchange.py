from types import SimpleNamespace
import json

from fastapi import Request
from pydantic import SecretStr

from app.oauth.base import ProviderIdentity
from app.routers import auth
from app.routers import oauth
from app.schemas import GoogleCodeExchangeRequest


def test_google_code_exchange_keeps_client_secret_server_side(monkeypatch):
    token_request: dict[str, object] = {}
    verified: dict[str, str | None] = {}

    class TokenResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"id_token": "signed-google-id-token"}

    class GoogleClient:
        def __init__(self, timeout: float):
            assert timeout == 10.0

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def post(self, url: str, *, data: dict[str, str]):
            assert url == "https://oauth2.googleapis.com/token"
            token_request.update(data)
            return TokenResponse()

    settings = SimpleNamespace(
        google_client_secret=SecretStr("server-only-secret"),
        google_client_ids=["web-client-id"],
        cors_origins=["https://flora.example"],
        frontend_url="",
    )
    monkeypatch.setattr(oauth, "get_settings", lambda: settings)
    monkeypatch.setattr(auth, "get_settings", lambda: settings)
    monkeypatch.setattr(oauth.httpx, "Client", GoogleClient)

    def verify(provider: str, id_token: str, nonce: str):
        verified.update(provider=provider, id_token=id_token, nonce=nonce)
        return ProviderIdentity("google", "subject", "flora@example.com", True, "Flora")

    monkeypatch.setattr(oauth, "_verify", verify)
    request = Request(
        {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": "POST",
            "scheme": "https",
            "path": "/auth/oauth/google/exchange",
            "raw_path": b"/auth/oauth/google/exchange",
            "query_string": b"",
            "headers": [
                (b"origin", b"https://flora.example"),
                (b"x-client-platform", b"web"),
            ],
            "server": ("flora.example", 443),
            "client": ("testclient", 1234),
            "root_path": "",
        }
    )

    result = oauth.google_code_exchange(
        GoogleCodeExchangeRequest(
            code="google-authorization-code",
            code_verifier="v" * 43,
            redirect_uri="https://flora.example/oauth/callback",
            client_id="web-client-id",
            nonce="secure-nonce",
        ),
        request,
    )

    assert json.loads(result.body) == {"id_token": "signed-google-id-token"}
    assert result.headers["cache-control"] == "no-store"
    assert token_request["client_secret"] == "server-only-secret"
    assert token_request["code_verifier"] == "v" * 43
    assert verified == {
        "provider": "google",
        "id_token": "signed-google-id-token",
        "nonce": "secure-nonce",
    }
