# FloraScan backend

The backend is a FastAPI service that provides the app's API, authentication,
scan storage, and plant-disease model inference.

## Requirements

- Python 3.12
- [uv](https://docs.astral.sh/uv/)
- PostgreSQL for a typical local or deployed setup (the SQLAlchemy database URL
  can also point to SQLite for lightweight development)
- Project dependencies declared in the repository-root `pyproject.toml`
- Model artifacts and their `model_cards.yaml` under the configured models
  directory to enable plant-disease inference; without them the API can start,
  but no inference models are available

Optional integrations:

- SMTP settings to send email through an SMTP server; the default `console`
  email backend is suitable for local development
- Google or Facebook OAuth credentials for those sign-in providers
- Cloudinary credentials for cloud scan-image storage; otherwise images are
  stored locally
- Ollama and a reachable Qdrant collection for RAG chat

## Install and configure

From the repository root, create the project virtual environment and install
the dependencies from `pyproject.toml` and `uv.lock`:

```bash
uv sync --no-install-project
cp backend/.env.example backend/.env
```

Run `uv sync --no-install-project` from the repository root; `uv` reads
`pyproject.toml` from the current directory, so no `.` argument is needed.
In Windows PowerShell, copy the environment file with:

```powershell
Copy-Item backend\.env.example backend\.env
```

Then switch to the backend directory and activate the root virtual environment:

```bash
cd backend
source ../.venv/bin/activate
```

On Windows PowerShell, activate it with:

```powershell
..\.venv\Scripts\Activate.ps1
```

Edit `.env` before starting the service. At minimum, set:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLAlchemy database URL; the example uses PostgreSQL |
| `SECRET_KEY` | Replace the example with a long, random secret |

For local development, create the PostgreSQL database named in `DATABASE_URL`
before running migrations. The sample URL is:

```text
postgresql+psycopg://postgres:postgres@localhost:5432/plant_disease
```

For SQLite development instead, set `DATABASE_URL=sqlite:///./plant_disease.db`.

Set `FRONTEND_URL` and `CORS_ORIGINS` to the frontend's origin when it differs
from the default Expo development origin (`http://localhost:8081`).

## Run

Apply database migrations:

```bash
alembic upgrade head
```

Start the development API:

```bash
uvicorn app.main:app --reload
```

The API is available at `http://127.0.0.1:8000`. In development, interactive
API documentation is available at `http://127.0.0.1:8000/docs`; the health
endpoint is `http://127.0.0.1:8000/health`.

## Administrator panel

Apply database migrations before using the administrator panel:

```bash
alembic upgrade head
```

Register a password-based account through the app first, then grant it
administrator access from the backend directory:

```bash
python -m app.admin_cli promote admin@example.com
```

Sign in at `http://127.0.0.1:8000/admin/`. The panel provides application
statistics, user creation/deactivation/password reset and role management, plus
PDF ingestion into the configured Qdrant collection. Deactivation retains scan
history and revokes refresh tokens. Uploaded PDFs use `MAX_UPLOAD_MB`,
`RAG_QDRANT_URL`, `RAG_QDRANT_COLLECTION`, and `RAG_EMBEDDING_MODEL`.

The backend reads `.env` from this directory (or the repository root). Values
in the shell environment take precedence. `MODELS_DIR` and `STORAGE_DIR` in
`.env.example` are relative paths; the default model path points to
`../models`.

## Tests and lint

With the virtual environment active:

```bash
pytest
ruff check app tests
```
