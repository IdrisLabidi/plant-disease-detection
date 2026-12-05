# FloraScan — Plant Disease Detection

FloraScan is a cross-platform plant disease scanning app and a model-development project. The app lets users scan a leaf, view disease predictions and an optional lesion mask, and review saved scans. It is built with Expo for web and native mobile, with a FastAPI backend for accounts, server-side inference, scan history, and an optional retrieval-augmented chat API.

The project is under active development. In particular, the chat API exists, but the app's Chat screen is currently a placeholder.

## What works today

- Email and social sign-in, account settings, and scan history.
- Leaf image capture or selection, followed by server-side inference or native on-device MobileNet inference.
- Top-three predictions, a low-confidence indicator, and optional lesion segmentation.
- Curated treatment and prevention advice for supported classes.
- A FastAPI chat API that can use retrieved plant-disease documents when its external services are configured.

Predictions are not a professional diagnosis. Model coverage and accuracy depend on the exported model and its training data; review the model contract in [`models/model_cards.yaml`](models/model_cards.yaml) before deploying model artifacts.

## Repository map

| Path | Purpose |
|---|---|
| [`app/`](app/) | Expo Router frontend for web, Android, and iOS |
| [`backend/app/`](backend/app/) | FastAPI routes, authentication, inference, persistence, and chat service |
| [`backend/alembic/`](backend/alembic/) | Database schema migrations |
| [`models/`](models/) | Model cards and local exported-model directory structure |
| [`configs/`](configs/) | Dataset class and source-label mapping configuration |
| [`scripts/`](scripts/) | Data, inference, and RAG ingestion utilities |
| [`notebooks/`](notebooks/) | Dataset exploration and model experiments |
| [`DATA.md`](DATA.md) | Dataset scope, labels, formats, splits, and licensing notes |
| [`architecture.md`](architecture.md) | Frontend/backend architecture and request flows |

Model weights and datasets are not committed to Git. See [`models/README.md`](models/README.md) for the expected model files and setup notes.

## Run the frontend

You need Node.js and npm. The app uses its own package manifest and lockfile:

```bash
cd app
npm ci
cp .env.example .env.local
npm run web
```

Set `EXPO_PUBLIC_API_URL` in `app/.env.local` to the URL where the backend is reachable. The example uses `http://localhost:8000`, which is suitable when the browser and backend run on the same machine. For a physical device, use a backend hostname or LAN address that the device can reach.

The frontend can start independently, but account features and server inference require the backend. `EXPO_PUBLIC_MOCK` is a configuration flag; it does not provide a mock API or fake inference responses.

For native development builds, use `npm run android` or `npm run ios` from `app/`. Google and Facebook sign-in require provider credentials and a development build. See [`app/README.md`](app/README.md) and [`app/docs/oauth_app_setup.md`](app/docs/oauth_app_setup.md) for app-specific setup.

## Run the backend

You need Python 3.12 or newer, a PostgreSQL database, and the project Python environment. Install the root project dependencies with `uv sync`, then configure the backend:

```bash
cp backend/.env.example backend/.env
```

At minimum, set `DATABASE_URL` to your PostgreSQL database and replace `SECRET_KEY` with a private random value. To run without the optional chat service, leave `OLLAMA_BASE_URL` empty in `backend/.env`; when it is set, the backend initializes Ollama, the configured Qdrant collection, and the embedding model during startup.

Apply database migrations and start the development server from the repository root:

```bash
cd backend
uv run --project .. --with alembic alembic upgrade head
cd ..
uv run fastapi dev backend/app/main.py
```

In development, the API documentation is available at <http://127.0.0.1:8000/docs> and the health endpoint at <http://127.0.0.1:8000/health>. Set `CORS_ORIGINS` and `FRONTEND_URL` in `backend/.env` to match the frontend origin when they differ from the example.

### Enable server inference

Obtain the exported TorchScript model files and their `model_config.json` files from the project's model artifact storage, and place them in the versioned structure described in [`models/README.md`](models/README.md). The backend reads preprocessing and output metadata from `models/model_cards.yaml`. Without compatible artifacts, the API can start, but server scan requests will report that the requested model is unavailable.

### Enable RAG chat

RAG chat is optional. Configure a reachable Ollama server and model, a running Qdrant instance with the configured collection, and the embedding model settings in `backend/.env`. Use [`scripts/rag_ingest.py`](scripts/rag_ingest.py) to prepare and ingest source documents. If these services are not available, leave `OLLAMA_BASE_URL` empty so the rest of the API can start without initializing RAG.

## Quality checks

Run frontend checks from `app/`:

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
```

Run backend tests from the repository root:

```bash
uv run pytest backend/tests
```

## Data and model work

Read [`DATA.md`](DATA.md) before downloading or changing datasets. It records intended class coverage, source mappings, split and cleaning rules, and licensing considerations. Reusable experiments and data utilities live in `notebooks/` and `scripts/`; exported model artifacts and their runtime contracts are managed separately from the training notebooks.

## Limitations

- Results are only meaningful for classes supported by the model that is actually loaded.
- Confidence scores do not guarantee correctness; field conditions may differ from training images.
- Some advice entries may be placeholders. Follow reviewed, local agricultural guidance for treatment decisions.
- Plant-disease predictions support decision-making and do not replace an agronomist or other qualified professional.
- Follow each dataset's license and attribution requirements; see [`DATA.md`](DATA.md).
