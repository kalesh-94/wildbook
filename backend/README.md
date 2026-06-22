# Echoes of the Wild — Backend API

Production-grade FastAPI + PostgreSQL backend for the single-book ecommerce site.
Powers checkout (Razorpay, webhook-confirmed), order tracking, the admin panel,
and editable site content.

> The React frontend lives in `../WildBook`. This backend preserves the exact
> request/response shapes the frontend already uses.

---

## Tech stack

| Concern        | Choice                                            |
|----------------|---------------------------------------------------|
| Framework      | FastAPI (sync DB routes run in threadpool)        |
| DB / ORM       | PostgreSQL + SQLAlchemy 2.0                        |
| Migrations     | Alembic                                           |
| Auth           | JWT access + refresh, bcrypt, role-based (RBAC)   |
| Payments       | Razorpay (signature + webhook verified)           |
| Storage        | Local disk (dev) / S3-compatible (prod)           |
| Email          | SMTP (console fallback in dev)                     |
| Invoices       | PDF via reportlab                                 |
| Security       | rate limiting, security headers, audit log, CORS  |

---

## Project layout

```
app/
  main.py            # app factory, middleware, security headers, static mount
  core/              # config, database, security (jwt/bcrypt), deps (RBAC), rate_limit, audit
  models/            # SQLAlchemy ORM — the 13 tables
  schemas/           # Pydantic request/response DTOs
  services/          # razorpay, email, invoice, order logic, storage/ (local|s3)
  api/routes/        # auth, checkout(+webhook), public, admin_*
alembic/             # migration env + versions/0001_initial_schema.py
scripts/seed.py      # roles, first admin, book, sample content
```

---

## Local setup

```bash
cd backend
python -m venv venv
venv\Scripts\activate            # Windows  (source venv/bin/activate on macOS/Linux)
pip install -r requirements.txt

cp .env.example .env             # then edit secrets (see below)

# Start Postgres (any of):
#   - docker compose up db
#   - a local Postgres install
#   - a Supabase project

alembic upgrade head             # create all tables
python -m scripts.seed           # roles, admin user, book, sample content

uvicorn app.main:app --reload    # http://127.0.0.1:8000  (docs at /docs)
```

Or the whole stack in one command:

```bash
docker compose up --build        # Postgres + API, migrations auto-run
```

### Required env values (`.env`)
Generate a strong JWT secret:
```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```
Set at minimum: `DATABASE_URL`, `JWT_SECRET_KEY`, `FIRST_ADMIN_PASSWORD`,
`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `CORS_ORIGINS`.
In **production** the app refuses to start if JWT/Razorpay secrets are left at
their placeholder values.

---

## Database — ER overview

13 tables (the 12 from the spec + a normalised `order_items`). Relationships:

```
roles 1───* users
users 1───* orders            (orders.user_id is NULLABLE → supports guest checkout)
users 1───* order_status_history   (changed_by_user_id)
users 1───* audit_logs        (actor_user_id, nullable)

book  1───* order_items

orders 1───* order_items           (CASCADE delete)
orders 1───1 payments              (CASCADE delete, unique order_id)
orders 1───* order_status_history  (CASCADE delete, append-only trail)

(standalone content) gallery, videos, testimonials, faq, contact_messages
```

Design rationale:
- **`order_items` snapshots** `title` + `unit_price` per line, so historical
  orders stay correct when the book's price/title later changes.
- **`payments` is 1:1 with `orders`** and stores the Razorpay ids, the captured
  amount (paise), status, and the raw provider payload for dispute resolution.
- **`order_status_history`** is append-only — every status change is recorded
  with who changed it, giving full order-tracking history.
- **Money:** order/book amounts are stored as integer **rupees** (matching the
  frontend); conversion to **paise** happens only at the Razorpay boundary and
  is what's stored in `payments.amount`.
- Two Postgres ENUMs: `order_status` (Pending→Confirmed→Packed→Shipped→
  Delivered / Cancelled) and `payment_status` (created/paid/failed/refunded).

Migrations:
```bash
alembic revision --autogenerate -m "describe change"   # after model edits
alembic upgrade head
alembic downgrade -1                                    # roll back one
```

---

## Payment flow (never trusts the frontend)

1. `POST /api/checkout/create-order` — server reads the **active book row**,
   computes the amount itself (ignores the client's `total_price`), creates a
   **PENDING** order + a Razorpay order + a `payments(created)` row, and returns
   `{order_id, amount, currency, key_id, order_number}`.
2. Frontend opens Razorpay checkout with that `order_id` and `key_id`.
3. Confirmation happens **two ways**, both signature-verified and idempotent:
   - `POST /api/checkout/verify` — fast path from the browser handler.
   - `POST /api/checkout/webhook` — **the source of truth** (HMAC-SHA256 with
     `RAZORPAY_WEBHOOK_SECRET`). Subscribe to `payment.captured` / `order.paid`
     in the Razorpay dashboard.
4. On first confirmation the order → **CONFIRMED**, stock is decremented, a
   status-history row is written, and a confirmation email is queued.

---

## Key endpoints

Public: `GET /api/book`, `/api/gallery`, `/api/videos`, `/api/testimonials`,
`/api/faq`; `POST /api/contact`; `GET /api/orders/track?order_number=&email=`.
Checkout: `POST /api/checkout/{create-order,verify,webhook}`.
Admin (Bearer, role=admin): `POST /api/admin/login` (form) · `/refresh` · `/me`;
`/api/admin/dashboard`; `/api/admin/orders` (+`/{id}/status`, `/{id}/invoice`,
`/export/csv`); `/api/admin/book/{id}`; `/api/admin/gallery`, `/videos`,
`/testimonials`, `/faq`, `/contact-messages`, `/users`.

Full interactive docs at `/docs` (disabled in production).

---

## Deployment (manual — do after local testing)

**Database — Supabase Postgres:** create a project, copy the connection string
into `DATABASE_URL` (use the `postgresql+psycopg2://...` form). Run
`alembic upgrade head` and `python -m scripts.seed` once against it.

**Backend — Render / Railway (paid):**
- Deploy this folder as a Docker service (the `Dockerfile` runs migrations then
  uvicorn) or set the start command:
  `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- Set all env vars from `.env.example` (`ENVIRONMENT=production`,
  `STORAGE_BACKEND=s3`, real Razorpay keys, strong `JWT_SECRET_KEY`).
- Put the deployed origin into `CORS_ORIGINS` (your Vercel domain) and set
  `PUBLIC_BASE_URL` to the backend's URL.
- Add the Razorpay webhook: `https://<backend>/api/checkout/webhook` with the
  same secret as `RAZORPAY_WEBHOOK_SECRET`.

**File storage in production:** set `STORAGE_BACKEND=s3` + the `S3_*` vars
(AWS S3, or Supabase Storage via `S3_ENDPOINT_URL`). Local disk is fine for dev
but is wiped on every Render/Railway redeploy.

**Frontend — Vercel:** set `VITE_API_URL=https://<your-backend-domain>` in the
Vercel project env, then deploy `../WildBook`.

---

## Security checklist (implemented)

- bcrypt password hashing · JWT access + refresh · role-based admin guard
- Server-authoritative pricing · Razorpay signature **and** webhook verification
- Rate limiting (slowapi) · security headers · CORS allow-list
- Input validation (Pydantic) · SQL-injection-safe (ORM, parameterised)
- Audit logging of admin mutations, logins, and payment events
- Secrets only via env; production refuses insecure placeholder secrets
