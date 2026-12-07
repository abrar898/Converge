# Converge - Real-Time Collaborative Editor

A Google Docs-style collaborative editor built with Django Channels + Yjs CRDT, featuring real-time synchronization, presence awareness, and offline support.

## Features

- Real-time collaborative editing with automatic conflict resolution (CRDT)
- Live presence indicators showing who's viewing/editing
- Cursor positions and selections visible to all collaborators
- Offline support with local persistence
- Document sharing with permission levels (owner/editor/viewer)
- Session-based authentication

## Tech Stack

### Backend
- Django 5.x
- Django Channels (WebSocket support)
- Django REST Framework
- SQLite (dev) / PostgreSQL (prod)
- pycrdt (maintained Rust/Yrs bindings for Python)

### Frontend
- React 18 + TypeScript
- Vite
- TailwindCSS
- TipTap (rich text editor)
- Yjs (CRDT)
- y-indexeddb (offline persistence)

## Project Structure

```
converge/
├── manage.py
├── requirements.txt
├── config/                      # Django project config
│   ├── settings/
│   │   ├── base.py
│   │   └── development.py
│   ├── urls.py
│   └── asgi.py
├── apps/
│   ├── users/                   # Authentication
│   ├── documents/               # Document models & REST API
│   └── collaboration/           # WebSocket consumers
└── frontend/                    # React app
    └── src/
        ├── components/
        │   ├── Editor/          # TipTap collaborative editor
        │   └── Presence/        # User avatars, cursors
        ├── services/            # WebSocket manager, Yjs provider
        ├── hooks/               # useYjs, useAuth
        └── pages/               # Login, Register, DocumentList, Editor
```

## Setup

### Prerequisites

- Python 3.11+
- Node.js 18+
- npm or yarn

### Backend Setup

```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run migrations
python manage.py migrate

# Create superuser (optional)
python manage.py createsuperuser

# Run development server
python manage.py runserver
# Or with Daphne for WebSocket support:
daphne -b 127.0.0.1 -p 8000 config.asgi:application
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Run development server
npm run dev
```

The frontend runs on http://localhost:5173 and proxies API/WebSocket requests to the backend.

## API Endpoints

### Authentication
- `GET /api/auth/csrf/` - Get CSRF token
- `POST /api/auth/register/` - Register new user
- `POST /api/auth/login/` - Login
- `POST /api/auth/logout/` - Logout
- `GET /api/auth/me/` - Get current user

### Documents
- `GET /api/documents/` - List user's documents
- `POST /api/documents/` - Create document
- `GET /api/documents/{id}/` - Get document details
- `PATCH /api/documents/{id}/` - Update document
- `DELETE /api/documents/{id}/` - Delete document
- `GET /api/documents/{id}/snapshot/` - Get document snapshot
- `GET /api/documents/{id}/ops/?since=seq` - Get operations since sequence
- `POST /api/documents/{id}/share/` - Share document
- `DELETE /api/documents/{id}/share/{user_id}/` - Revoke access

### WebSocket
- `ws://localhost:8000/ws/docs/{document_id}/` - Real-time collaboration

## Testing

### Backend Tests
```bash
python manage.py test
```

### Frontend Tests
```bash
cd frontend
npm test
```

## Manual Testing

1. Open http://localhost:5173 in two browser windows
2. Register/login with different accounts
3. Create a document and share it with the other user
4. Open the document in both windows
5. Type in both simultaneously - changes should merge
6. Disconnect one window (disable network)
7. Continue typing in offline window
8. Reconnect - changes should sync

## Architecture

### CRDT Synchronization

The application uses Yjs, a CRDT (Conflict-free Replicated Data Type) library, for real-time synchronization:

1. Each client maintains a local Y.Doc instance
2. Changes are encoded as updates and sent via WebSocket
3. The server maintains a Y.Doc using y-py (Rust bindings)
4. Updates are broadcast to all connected clients
5. CRDTs ensure eventual consistency without conflicts

### WebSocket Protocol

Messages are binary-encoded following the Yjs sync protocol:

- **Sync Step 1**: Client sends state vector
- **Sync Step 2**: Server sends missing updates
- **Update**: Incremental changes

Presence/awareness uses JSON text messages for simplicity.

### Offline Support

- y-indexeddb persists the Y.Doc to IndexedDB
- Pending updates are queued when offline
- On reconnect, full sync protocol ensures consistency

## Deploy to Render (one service, free plan)

Django serves the built React app, the REST API and the WebSocket from one
origin, so session cookies, CSRF and `wss://` work with no CORS setup.

1. Push this repo to GitHub.
2. In Render, choose **New → Blueprint** and pick the repo. `render.yaml` creates
   the `converge` web service with a generated `SECRET_KEY`.
3. Wait for the first deploy (`build.sh` installs Python deps, builds the React
   bundle and collects static files; `start.sh` migrates, seeds the demo data and
   starts Daphne).

Demo accounts: `demo / demo`, `alice / password123`, `bob / password123`.
Open the same document as two users (one in a private window) to see live
cursors and edits.

| Variable | Required | Purpose |
| --- | --- | --- |
| `SECRET_KEY` | yes (auto) | Django secret, generated by the blueprint |
| `DJANGO_SETTINGS_MODULE` | yes (auto) | `config.settings.production` |
| `DATABASE_URL` | no | Postgres URL. Without it SQLite is used and resets to the demo seed on every deploy or restart |
| `REDIS_URL` | no | Redis channel layer, needed only to run more than one instance |
| `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS` | no | Extra hosts for a custom domain (`*.onrender.com` is already allowed) |

The free plan sleeps after 15 minutes idle; the first request after that takes
about a minute while it wakes.

### Run the production build locally

```bash
npm --prefix frontend ci && npm --prefix frontend run build
export DJANGO_SETTINGS_MODULE=config.settings.production SECRET_KEY=dev
python manage.py collectstatic --noinput && python manage.py migrate && python manage.py seed_data
daphne -p 8000 config.asgi:application   # http://localhost:8000
```

## License

MIT
