# Architecture

This document describes the current app and API implementation. It focuses on runtime behavior; model training and dataset preparation are separate workflows.

## System overview

```mermaid
flowchart LR
    User[User]
    Web[Expo web app]
    Native[Expo native app]
    API[FastAPI backend]
    Auth[Auth and account routes]
    Scan[Scan and history routes]
    Infer[Image preprocessing and inference]
    Registry[Model registry]
    Weights[Versioned model artifacts]
    DB[(SQL database)]
    Storage[Local files or Cloudinary]
    Chat[Optional RAG chat service]
    Qdrant[(Qdrant document collection)]
    Ollama[Ollama model server]
    Device[ExecuTorch MobileNet models]

    User --> Web
    User --> Native
    Web -->|HTTPS / JSON / multipart| API
    Native -->|HTTPS / JSON / multipart| API
    Native -->|on-device scan| Device
    API --> Auth
    API --> Scan
    Scan --> Infer
    Infer --> Registry
    Registry --> Weights
    Auth --> DB
    Scan --> DB
    Scan --> Storage
    API --> Chat
    Chat --> Qdrant
    Chat --> Ollama
```

The frontend is a client of the API, not a server-rendered view. Native inference is a separate path that runs bundled model files on the device; server-side inference sends the image to the backend.

## Frontend

The Expo app is in [`app/`](app/), uses TypeScript and Expo Router, and targets web, Android, and iOS.

- [`app/app/_layout.tsx`](app/app/_layout.tsx) creates the shared providers and root navigator.
- [`app/app/(auth)/`](app/app/(auth)/) contains registration, login, verification, and password recovery screens.
- [`app/app/(tabs)/`](app/app/(tabs)/) contains scan, history, settings, and chat routes. The chat UI is currently a placeholder.
- [`app/src/auth/AuthProvider.tsx`](app/src/auth/AuthProvider.tsx) restores the current session, exposes account actions, and provides the shared API client.
- [`app/src/api/client.ts`](app/src/api/client.ts) adds access tokens to authenticated requests, refreshes expired sessions, and parses API errors.
- [`app/src/inference/`](app/src/inference/) selects server or device inference. [`app/src/content/`](app/src/content/) provides the curated advice shown with results.

### Authentication from the app

After startup, `AuthProvider` restores the saved user and refreshes the session. API calls use bearer access tokens. The native client sends refresh tokens in the request body and uses platform-specific token storage. The web client uses a backend-set, HTTP-only refresh cookie with credentialed requests. The backend's CORS and browser-origin settings must allow the deployed frontend origin.

### Scan paths

**Server inference:** the app sends the selected image and inference options as a multipart `POST /scans` request. The API returns prediction metadata and, when available, a mask reference. The app displays the result and can load the mask through the API client.

**Native inference:** the native app bundles `.pte` classifier and segmenter assets and uses ExecuTorch for on-device MobileNet predictions. This path does not need the inference request to send the image to the backend. The backend also exposes `POST /scans/ingest` for accepting client-generated results; API availability does not imply that every client flow automatically syncs a local result.

The UI supports selecting images and opening the camera where available. Server-side scans require a valid session and are persisted in the user's scan history.

## Backend

The API is a FastAPI application assembled in [`backend/app/main.py`](backend/app/main.py). It configures CORS, registers routes, and initializes shared services during application startup.

| Area | Implementation |
|---|---|
| Routes | `backend/app/routers/` — health, auth, OAuth, account, model listing, scans, and chat |
| Authentication | `backend/app/security.py`, `backend/app/deps.py`, and `backend/app/routers/auth.py` |
| Database | SQLAlchemy models in `backend/app/models.py`, sessions in `backend/app/db.py`, and Alembic migrations in `backend/alembic/` |
| Inference | Image sanitation/preprocessing and classifier/segmenter execution in `backend/app/ml/` |
| Model loading | `backend/app/ml/registry.py` loads TorchScript artifacts and metadata from model cards |
| Image storage | `backend/app/storage.py` selects local file storage or Cloudinary when all Cloudinary credentials are configured |
| Chat | `backend/app/services/rag_chat.py` provides optional retrieval-augmented responses |

At startup, `ModelRegistry` reads `models/model_cards.yaml` and looks for compatible versioned model artifacts. The model card and adjacent `model_config.json` describe input dimensions, normalization, class ordering, output interpretation, and thresholds. The scan endpoint sanitizes the uploaded image, preprocesses it according to this metadata, runs classification and optional segmentation, then stores scan metadata and image artifacts.

The SQL database stores accounts, authentication tokens, and scan records. By default, image and mask files are written to local storage; Cloudinary is used when its credentials are configured. These are separate concerns: changing image storage does not move relational metadata out of the SQL database.

## Optional RAG chat

The chat routes are exposed at `POST /chat` and `POST /chat/stream`. During backend startup, the RAG service is initialized only when `OLLAMA_BASE_URL` is non-empty. It uses Hugging Face embeddings to query a configured Qdrant collection and Ollama to generate responses grounded in retrieved documents. The API returns source metadata with answers and can stream tokens using server-sent events.

Chat-session memory is held in the service process and keyed by the supplied session ID; it is not stored in the SQL database. The Qdrant collection and Ollama server are external dependencies. Without a configured RAG service, the chat API responds as unavailable, while other API features can still run.

## Model and data development

Training and serving are distinct:

- Dataset scope, formats, cleaning, splits, and licenses are documented in [`DATA.md`](DATA.md).
- Source label mappings and class configuration live under [`configs/`](configs/).
- Exploration and training experiments are in [`notebooks/`](notebooks/).
- Reusable utilities, inference scripts, and RAG ingestion are in [`scripts/`](scripts/).
- Runtime model contracts are in [`models/model_cards.yaml`](models/model_cards.yaml); model weights and datasets are intentionally kept outside Git.

The backend does not train models during API requests. Exported artifacts must match the model card and expected directory layout before server inference can use them.

## Configuration boundaries

- Frontend build-time settings use `EXPO_PUBLIC_*` values, including `EXPO_PUBLIC_API_URL`, in `app/.env.local`.
- Backend runtime settings use environment variables loaded from `backend/.env` or the project-level `.env`. See [`backend/.env.example`](backend/.env.example).
- Database schema changes are applied with Alembic migrations; starting the API does not replace the migration workflow.
- Production frontend URLs must use HTTPS. Production CORS origins should be explicit rather than wildcard origins.

