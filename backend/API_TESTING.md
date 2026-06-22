# 🧪 API Testing Guide — Echoes of the Wild-> Build production ecommerce backend for book website

How to exercise every endpoint using the interactive Swagger docs at
**http://127.0.0.1:8000/docs** (or ReDoc at `/redoc`).

---------------
cd backend && python -m venv venv && venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env      # set secrets
alembic upgrade head && python -m scripts.seed
uvicorn app.main:app --reload    # /docs for Swagger
-------------
## 0. Before you start

### Start the backend
```bash
cd backend
venv\Scripts\activate
uvicorn app.main:app --reload
```
Open **http://127.0.0.1:8000/docs**.

> ⚠️ If you changed code or `.env`, **restart uvicorn** (or rely on `--reload`)
> so the new settings load.

### Admin credentials
From your `.env`:
```
username: admin
password: admin123        # = FIRST_ADMIN_PASSWORD
```
> If login ever returns **401**, the DB password is out of sync with `.env`
> (seeding never overwrites an existing admin). Re-sync it:
> ```bash
> python -c "from app.core.config import settings; from app.core.database import SessionLocal; from app.core.security import hash_password; from app.models.user import User; db=SessionLocal(); u=db.query(User).filter(User.username==settings.first_admin_username).first(); u.hashed_password=hash_password(settings.first_admin_password); db.commit(); print('reset')"
> ```

### First-time DB setup (only once)
```bash
alembic upgrade head        # create tables
python -m scripts.seed      # roles, admin, book, sample content
```

---

## 1. Health check (no auth)

| Method | Path | Expect |
|--------|------|--------|
| GET | `/` | `{"message": "...", "status": "ok"}` |
| GET | `/health` | `{"status": "healthy", ...}` |

If these fail in the browser → backend isn't running / wrong port.

---

## 2. Logging in on Swagger (to test admin endpoints)

The admin endpoints have a 🔒 icon. To call them:

1. Click the green **Authorize** button (top-right of `/docs`).
2. In the dialog, enter:
   - **username:** `admin`
   - **password:** `admin123`
   - (leave client_id / client_secret blank)
3. Click **Authorize** → **Close**.

Swagger now sends the `Bearer` token automatically on every 🔒 request.
(Behind the scenes it calls `POST /api/admin/login`, which returns
`access_token`, `refresh_token`, `token_type`.)

> Token expires in 30 min (`ACCESS_TOKEN_EXPIRE_MINUTES`). Re-Authorize, or use
> `POST /api/admin/refresh` with the `refresh_token` to get a new access token.

---

## 3. Public endpoints (no auth)

| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/book` | The single product |
| GET | `/api/gallery` | `?category=Mammals` optional |
| GET | `/api/videos` | |
| GET | `/api/testimonials` | |
| GET | `/api/faq` | |
| POST | `/api/contact` | Body below |
| GET | `/api/orders/track` | `?order_number=...&email=...` |

**POST `/api/contact`** body:
```json
{
  "name": "Jane Reader",
  "email": "jane@example.com",
  "phone": "+91 98765 43210",
  "subject": "Bulk Order",
  "message": "I'd like to order 20 copies."
}
```
Expect `201` + a thank-you message. View it later under
`GET /api/admin/contact-messages`.

---

## 4. Checkout flow (payments)

> Real Razorpay test keys are needed for a full end-to-end payment. Put them in
> `.env` (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`). Without valid keys,
> `create-order` returns **502** (gateway error) — that's expected.

**Step 1 — `POST /api/checkout/create-order`**
```json
{
  "items": [
    { "id": "echoes-of-the-wild-book", "title": "Echoes of the Wild", "price": 2499, "quantity": 1, "image": "" }
  ],
  "shipping": {
    "name": "Jane Reader", "email": "jane@example.com", "phone": "9876543210",
    "address": "12 Forest Lane", "city": "Pune", "state": "Maharashtra", "pincode": "411001"
  },
  "total_price": 2499
}
```
Returns `{order_id, amount, currency, key_id, order_number}`.
> 🔒 Security note: the server **ignores** your `total_price` and recomputes the
> amount from the book row. The order is created as **Pending** (unpaid).

**Step 2 — payment** happens in the browser via Razorpay's modal (the frontend
does this). For API testing you normally stop here, or simulate Step 3.

**Step 3 — confirmation** (signature-verified, never trusts the client):
- `POST /api/checkout/verify` — browser fast-path.
- `POST /api/checkout/webhook` — the authoritative path (Razorpay calls this).
  Configure it in the Razorpay dashboard pointing at
  `https://<your-backend>/api/checkout/webhook` with `RAZORPAY_WEBHOOK_SECRET`.

Both require a valid signature, so they can't be faked from Swagger — that's
the point. Test the real flow from the frontend with Razorpay test cards.

---

## 5. Admin endpoints (🔒 require Authorize from §2)

### Dashboard
| Method | Path | Returns |
|--------|------|---------|
| GET | `/api/admin/dashboard` | totals + recent orders |

### Orders
| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/admin/orders` | `?status_filter=Pending` optional |
| GET | `/api/admin/orders/{order_id}` | single order |
| PUT | `/api/admin/orders/{order_id}/status` | body `{"status":"Shipped"}` |
| GET | `/api/admin/orders/{order_id}/invoice` | downloads a PDF |
| GET | `/api/admin/orders/export/csv` | downloads all orders as CSV |

Valid statuses: `Pending, Confirmed, Packed, Shipped, Delivered, Cancelled`.

### Book management
| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/admin/book` | current book |
| PUT | `/api/admin/book/{book_id}` | partial update, e.g. `{"price":2299,"stock":50}` |

### Gallery (image uploads)
| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/admin/gallery` | all images |
| POST | `/api/admin/gallery` | **multipart form**: `file` + optional `title,location,category,sort_order` |
| PUT | `/api/admin/gallery/{image_id}` | edit metadata |
| DELETE | `/api/admin/gallery/{image_id}` | removes DB row + stored file |

> On Swagger, the POST shows a file-picker for `file`. Uploaded files are served
> at `/static/...` in local mode.

### Videos / Testimonials / FAQ (CRUD)
| Resource | List | Create | Update | Delete |
|----------|------|--------|--------|--------|
| Videos | `GET /api/admin/videos` | `POST` | `PUT /{id}` | `DELETE /{id}` |
| Testimonials | `GET /api/admin/testimonials` | `POST` | `PUT /{id}` | `DELETE /{id}` |
| FAQ | `GET /api/admin/faq` | `POST` | `PUT /{id}` | `DELETE /{id}` |

Example **POST `/api/admin/faq`**:
```json
{ "question": "Do you ship internationally?", "answer": "Currently India only.", "sort_order": 4 }
```

### Contact inbox
| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/admin/contact-messages` | all submissions |
| PUT | `/api/admin/contact-messages/{id}/read` | mark read |

### User management
| Method | Path | Notes |
|--------|------|-------|
| GET | `/api/admin/users` | list users |
| PUT | `/api/admin/users/{id}/active` | body `{"is_active": false}` (can't disable yourself) |
| DELETE | `/api/admin/users/{id}` | (can't delete yourself) |

---

## 6. Common issues

| Symptom | Cause / fix |
|---------|-------------|
| Browser: **Failed to fetch** / Failed to connect | Backend not running, or frontend pointing at wrong URL. Start uvicorn; check `WildBook/.env` `VITE_API_URL` and **restart `npm run dev`** after changing it. |
| Login **401** | DB admin password ≠ `.env`. Re-sync (see §0). |
| `create-order` **502** | Razorpay keys missing/invalid in `.env`. |
| `verify`/`webhook` **400 invalid signature** | Expected unless called by real Razorpay with the right secret. |
| Admin endpoint **401** | Click **Authorize** in Swagger first (§2). |
| **429 Too Many Requests** | Rate limit hit (e.g. 10 logins/min). Wait a minute. |

---

## 7. Quick curl reference

```bash
# health
curl http://127.0.0.1:8000/health

# login (form-urlencoded) -> copy access_token
curl -X POST http://127.0.0.1:8000/api/admin/login \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=admin&password=admin123"

# authed call
curl http://127.0.0.1:8000/api/admin/dashboard \
  -H "Authorization: Bearer <ACCESS_TOKEN>"

# public
curl http://127.0.0.1:8000/api/book
```
