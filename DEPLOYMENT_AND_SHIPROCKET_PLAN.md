# 🚀 Plan — Backend Deployment (no sleep) + Shiprocket Delivery Integration

> **Status: PLAN ONLY.** Nothing in this document has been applied to the code.
> It is grounded in the current backend (`backend/app/...`) so it can be executed
> later step-by-step. Two independent parts — do **Part A (deploy)** first, then
> **Part B (Shiprocket)** once the backend is live and reachable by webhooks.

---

# PART A — Deploy the backend so it never sleeps

## A0. What we are deploying (current state)
- **Backend:** FastAPI + PostgreSQL (SQLAlchemy 2.0, Alembic), Razorpay, JWT admin auth.
  - Entry point: `app.main:app`
  - `Dockerfile` already exists and runs `alembic upgrade head && uvicorn …`.
  - Config via env vars (`backend/app/core/config.py`), prod refuses insecure secrets.
  - File storage abstraction: `local` (dev) / `s3` (prod).
- **Frontend:** Vite/React in `WildBook/` → deploy on **Vercel** (reads `VITE_API_URL`).
- **DB:** PostgreSQL (Supabase / Neon / managed).

## A1. The "sleep" problem — why it happens & the recommendation
Free tiers **sleep/idle** the web service after ~15 min of no traffic → first request
after idle takes 30–60s (cold start). For a real store this is unacceptable.

**Two things can sleep — both must be handled:**
1. The **web service** (the API container).
2. The **database** (Supabase free *pauses* a project after 7 days inactivity; Neon
   free *auto-suspends* compute after 5 min but resumes in ~milliseconds).

### Platform comparison (web service)

| Platform | Always-on (no sleep)? | Approx cost | Docker support | Notes |
|----------|----------------------|-------------|----------------|-------|
| **Render – Starter** ⭐ | ✅ Yes (paid never sleeps) | ~$7/mo | ✅ (our Dockerfile) | Simplest; great DX; free tier *does* sleep |
| **Railway – Hobby** | ✅ Yes | ~$5/mo usage-based | ✅ | Was our original target; usage metered |
| **Fly.io** | ✅ Yes (set `min_machines_running = 1`) | ~$3–5/mo | ✅ | Cheapest always-on; slightly more setup |
| **Koyeb – Hobby** | ✅ free nano stays running | Free / paid | ✅ | Free instance doesn't hard-sleep; limited resources |
| **DigitalOcean App Platform** | ✅ Yes | ~$5/mo | ✅ | Solid, predictable pricing |
| **VPS (Hetzner/DO droplet)** | ✅ Yes | ~$4–6/mo | manual | Full control, you manage OS/SSL/updates |

> ⭐ **Recommended primary: Render Starter ($7/mo)** — our `Dockerfile` works as-is,
> migrations auto-run on deploy, zero sleep, easy env + logs. **Runner-up: Fly.io**
> if you want the lowest always-on cost.

### Database recommendation
- **Supabase (paid, ~$25/mo)** — matches our memory/README target; or stay on **free**
  and **prevent the 7-day pause** by ensuring the site gets at least weekly traffic
  (a weekly health cron is enough). For production, paid is safer.
- **Alternative: Neon** — generous free tier, no project pause; compute auto-suspends
  but wakes in ms (fine for our load). Connection string drops straight into `DATABASE_URL`.
- **Alternative: Render PostgreSQL** — keeps everything on one platform.

> ⚠️ Whatever DB you pick, the connection string must use the
> `postgresql+psycopg2://…` driver prefix (that's what SQLAlchemy expects here).
> If the password contains special chars (e.g. `@`), URL-encode it (`@` → `%40`).

### "Keep-alive" note (only relevant if you ever use a free web tier)
A cron (e.g. **cron-job.org** / **UptimeRobot**) hitting `GET /health` every ~10 min
can stop the 15-min idle-sleep on Render free — **but** free tiers also have monthly
hour caps and still cold-start after deploys, so this is a stop-gap, **not** a
production solution. **Use a paid Starter tier instead.** (A weekly ping to keep a
*free Supabase DB* from pausing is, however, a legitimate use of a cron.)

## A2. Pre-deploy checklist (env + hardening)
Set these as environment variables on the host (never commit real values):

| Var | Production value |
|-----|------------------|
| `ENVIRONMENT` | `production` (enables HSTS, disables `/docs`, triggers secret checks) |
| `DEBUG` | `false` |
| `DATABASE_URL` | managed Postgres URL (`postgresql+psycopg2://…`) |
| `JWT_SECRET_KEY` | 64-char random — `python -c "import secrets;print(secrets.token_urlsafe(64))"` |
| `CORS_ORIGINS` | your Vercel domain(s), comma-separated, no trailing slash |
| `PUBLIC_BASE_URL` | the deployed backend URL (used for media links) |
| `FIRST_ADMIN_*` | real admin username/email/strong password |
| `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET` | **live** keys + webhook secret |
| `STORAGE_BACKEND` | `s3` (local disk is wiped on every redeploy) |
| `S3_*` | bucket creds (AWS S3 or Supabase Storage via `S3_ENDPOINT_URL`) |
| `SMTP_*` | real SMTP creds (else emails only log to console) |

> Reminder: `app/main.py` **refuses to boot in production** if `JWT_SECRET_KEY` /
> Razorpay secrets are still placeholders — so fill them before deploy.

## A3. Deploy steps (Render + Supabase + Vercel)
1. **Database**
   - Create the Postgres instance (Supabase/Neon/Render PG); copy its connection string.
   - Locally (or via a one-off job) point `DATABASE_URL` at it and run:
     `alembic upgrade head` then `python -m scripts.seed`.
     (Or let the Dockerfile run migrations on first deploy; still run `seed` once.)
2. **Backend (Render Starter)**
   - New **Web Service** → connect the repo → root dir `backend/` → environment **Docker**.
   - Instance type: **Starter** (no sleep).
   - Add all env vars from A2. Health check path: `/health`.
   - Deploy. Confirm `GET /health` returns `200` and `/docs` is disabled (prod).
3. **Frontend (Vercel)**
   - Import `WildBook/`; set `VITE_API_URL=https://<your-backend-domain>`.
   - Redeploy; verify the Shop price loads and admin login works.
4. **Razorpay**
   - In the Razorpay dashboard, set the webhook URL to
     `https://<your-backend-domain>/api/checkout/webhook` with the same secret as
     `RAZORPAY_WEBHOOK_SECRET`; subscribe to `payment.captured` (+ `order.paid`).
5. **Post-deploy verification**
   - `GET /health` ✅ · admin login ✅ · place a ₹1 test order end-to-end ✅ ·
     order appears in admin with status flow ✅ · confirmation email ✅.

## A4. Ops niceties (optional, later)
- Point a custom domain (`api.yoursite.com`) at the backend; update `CORS_ORIGINS`.
- Enable platform auto-deploy on `main` push.
- Add log-based alerting; keep the weekly DB keep-alive cron if on free Supabase.

---

# PART B — Shiprocket integration (accurate, real-world delivery)

## B0. How Shiprocket fits our current flow
Today the order lifecycle (in `app/services/order_service.py`) is:
```
create_pending_order → (Razorpay) → mark_order_paid → status = CONFIRMED
admin manually moves status: Confirmed → Packed → Shipped → Delivered
```
Shiprocket will **automate the Shipped/Delivered part** and give real couriers, AWB
tracking numbers, labels, and live status — instead of the admin guessing.

The `orders` table already has everything Shiprocket needs for the address:
`customer_name, customer_email, customer_phone, address, city, state, pincode,
order_number, total_amount`, plus line items. **What's missing: package weight &
dimensions** (Shiprocket requires them for accurate rate + courier selection).

## B1. Prerequisites (account side — do these in Shiprocket, no code)
1. Create a **Shiprocket account**; complete **KYC** (company/GST/bank) — required to ship.
2. **Recharge the wallet** (Shiprocket debits shipping charges per order).
3. Add a **Pickup Address** (Settings → Pickup Addresses). Note its **nickname** —
   it becomes the `pickup_location` value in the API.
4. Create an **API user** (Settings → API → Configure) — a dedicated email/password
   used only for the API (separate from your login).
5. Weigh & measure the packed book once: e.g. a 312-page hardcover ≈ **1.2–2.0 kg**,
   box ≈ **30 × 24 × 4 cm**. These feed accurate rates.

> ⚠️ Shiprocket has **no true sandbox**. Integrate against the live account but test
> with one real low-value order and cancel it after AWB if needed.

## B2. Shiprocket API reference we'll use
Base URL: `https://apiv2.shiprocket.in/v1/external`

| Purpose | Endpoint |
|---------|----------|
| Auth (token valid ~10 days) | `POST /auth/login` `{email,password}` → `{token}` |
| Serviceability + rate | `GET /courier/serviceability/?pickup_postcode=&delivery_postcode=&weight=&cod=0/1` |
| Create order (adhoc) | `POST /orders/create/adhoc` |
| Assign AWB (courier) | `POST /courier/assign/awb` `{shipment_id}` |
| Schedule pickup | `POST /courier/generate/pickup` `{shipment_id}` |
| Shipping label (PDF) | `POST /courier/generate/label` `{shipment_id[]}` |
| Track by AWB | `GET /courier/track/awb/{awb}` |
| Status webhook | Shiprocket → our URL, verified by a shared `x-api-key` token |

## B3. Backend changes (planned — file by file)

**1) Config — `app/core/config.py`** (add settings)
```
shiprocket_email, shiprocket_password
shiprocket_pickup_location           # the nickname from B1.3
shiprocket_base_url = "https://apiv2.shiprocket.in/v1/external"
shiprocket_webhook_token             # shared secret to verify incoming webhooks
shiprocket_channel_id  (optional)
# default package dims/weight (fallback if book has none)
package_weight_kg = 1.5, package_length_cm = 30, package_breadth_cm = 24, package_height_cm = 4
shiprocket_enabled = false           # feature flag so deploy is safe before config is ready
```
Add the same keys to `.env.example`.

**2) New service — `app/services/shiprocket_service.py`**
- `_get_token()` — login, **cache token ~9 days** (in-memory; re-login on 401).
- `check_serviceability(delivery_pincode, weight, cod)` → cheapest courier + ETA.
- `create_shipment(order)` — build payload from the `Order` row + line items, call
  `/orders/create/adhoc`; return `{shiprocket_order_id, shipment_id}`.
- `assign_awb(shipment_id)` → `{awb_code, courier_name}`.
- `schedule_pickup(shipment_id)`.
- `get_label(shipment_id)` → label PDF URL.
- `track(awb)` → normalized status + checkpoints.
- All wrapped in try/except with logging; **never crash the order flow** if Shiprocket
  is down (mirror the email-service resilience pattern).

**3) New model + migration — `app/models/shipment.py`** (1:1 with `orders`)
```
Shipment: id, order_id (FK unique), shiprocket_order_id, shipment_id, awb_code,
          courier_name, label_url, status (raw shiprocket status string),
          tracking_url, raw_response (Text/JSON), created_at, updated_at
```
- Add to `app/models/__init__.py`.
- New Alembic migration `0002_add_shipments.py` (+ optionally add
  `weight_grams, length_cm, breadth_cm, height_cm` columns to `book` so the admin can
  set real package size in the Book tab).

**4) Hook into the order lifecycle — `app/services/order_service.py`**
- Recommended trigger = **admin-driven**, not automatic, so the admin controls when a
  parcel is actually handed over:
  - When admin sets status → **Packed**, fire (in a background task):
    `create_shipment → assign_awb → schedule_pickup`, then store the `Shipment` row and
    move order → **Shipped** once AWB exists.
  - Alternative (fully automatic): create the Shiprocket order inside `mark_order_paid`
    right after `CONFIRMED` so it shows in the Shiprocket panel immediately. Pick one;
    **admin-driven is safer** for a single-book store.
- Keep our `OrderStatus` enum as the source of truth; Shiprocket status maps onto it (B4).

**5) Routes**
- **Public:** `GET /api/shipping/serviceability?pincode=` → real ETA/serviceable
  (replaces the fake check in `Shop.tsx`'s `checkDelivery`).
- **Admin:** under `/api/admin/orders/{id}/`:
  - `POST /ship` → create shipment + AWB + pickup (manual trigger).
  - `GET /label` → redirect/stream the Shiprocket label PDF.
  - `GET /track` → live tracking for that order.
- **Webhook:** `POST /api/shipping/webhook` — verify `x-api-key` against
  `shiprocket_webhook_token`; map incoming status → update `Order.status` +
  append `OrderStatusHistory` + (reuse) send status email.

**6) Status mapping (Shiprocket → our `OrderStatus`)**
| Shiprocket status | Our status |
|-------------------|-----------|
| NEW / PICKUP SCHEDULED / PICKUP GENERATED | `Packed` |
| PICKED UP / IN TRANSIT / OUT FOR DELIVERY | `Shipped` |
| DELIVERED | `Delivered` |
| CANCELLED / RTO INITIATED / RTO DELIVERED | `Cancelled` |

## B4. Frontend touchpoints (small, additive)
- **Shop pincode check** (`WildBook/src/components/Shop/Shop.tsx`): wire `checkDelivery`
  to the new `/api/shipping/serviceability` endpoint → show real ETA + serviceability
  instead of the current hardcoded message.
- **Admin dashboard** (`AdminDashboard.tsx`): in the Orders tab add a **"Ship"** button
  (calls `POST /api/admin/orders/{id}/ship`), show **AWB / courier / tracking link**,
  and a **"Print Label"** button.
- **Customer order tracking**: the existing `GET /api/orders/track` response can be
  extended to include `awb_code`, `courier_name`, `tracking_url` so buyers see live status.

## B5. End-to-end order → delivery flow (target)
```
1. Buyer pays → Razorpay webhook → mark_order_paid → CONFIRMED (unchanged)
2. Admin packs book → clicks "Ship" in dashboard
3. Backend: create Shiprocket order → assign AWB → schedule pickup → save Shipment
4. Order → Shipped; buyer emailed AWB + tracking link
5. Courier scans update Shiprocket → Shiprocket webhook → we sync status
6. DELIVERED status → Order → Delivered + email
```

## B6. Testing plan (no real sandbox)
1. Set `shiprocket_enabled=true` + creds in a **staging** deploy first.
2. `check_serviceability` for a few known pincodes (e.g. 400001, 110001) — verify
   couriers + rates returned.
3. Create ONE real test order for a nearby pincode; assign AWB; **immediately cancel**
   the shipment in the Shiprocket panel if you don't want it shipped (before pickup).
4. Trigger the webhook from Shiprocket's test/“resend” and confirm our status sync.
5. Verify label PDF downloads and tracking endpoint returns checkpoints.

## B7. Security & resilience
- Store Shiprocket creds **only** as env vars (never in code/repo).
- Verify the webhook `x-api-key`; reject otherwise (mirror Razorpay webhook handling).
- Wrap all Shiprocket calls so a failure logs + surfaces to admin but **never breaks**
  payment/order creation. Make shipment creation **retry-able** from the admin UI.
- Idempotency: store `shiprocket_order_id`/`awb_code`; don't re-create if already present.

## B8. Rollout order (when we execute)
1. Add config + `shiprocket_enabled=false`, deploy (no behavior change).
2. Add `Shipment` model + migration; run `alembic upgrade head`.
3. Implement `shiprocket_service` + serviceability endpoint; test read-only calls.
4. Add admin "Ship"/label/track endpoints + dashboard buttons.
5. Add webhook + status mapping.
6. Wire Shop pincode + customer tracking.
7. Flip `shiprocket_enabled=true` in prod after staging passes B6.

---

## Cost summary (monthly, indicative)
| Item | Choice | Cost |
|------|--------|------|
| Backend (no sleep) | Render Starter | ~$7 |
| Database | Supabase free (weekly ping) or Neon free | $0 (paid ~$25 if needed) |
| Frontend | Vercel Hobby | $0 |
| Shipping | Shiprocket | wallet/usage per shipment |
| **Baseline** | | **~$7/mo + per-shipment courier cost** |

## Open decisions to confirm before executing Part B
1. **Trigger:** auto-create shipment on payment, or admin-clicks-"Ship"? (Plan recommends admin-click.)
2. **Package weight/dimensions:** fixed in config, or editable per-book in the admin Book tab? (Recommend editable.)
3. **COD:** prepaid only (current), or also enable Cash-on-Delivery via Shiprocket?
4. **DB host** for production: Supabase (paid) vs Neon (free) vs Render PG.
---

# 🚦 Pre-launch checklist (added 2026-06-25)

## Google OAuth — make it final (REQUIRED before go-live)
Currently the Google app is in **Testing mode** → only test users
(`tentno09@gmail.com`, `mahajankalesh@gmail.com`) can sign in with Google.
**One-time, no code change:**
1. Google Cloud Console → **Audience → Publish app** → confirm. Basic scopes
   (email, name, openid) need **no verification** → instantly works for all customers.
2. Add the **production frontend domain** (Vercel URL) to the OAuth client's
   **Authorized JavaScript origins** (keep `http://localhost:5173` for dev).

## Env to set on the hosts at deploy
- Backend: `GOOGLE_CLIENT_ID`, `FRONTEND_URL` (= live domain, for password-reset links),
  plus existing `DATABASE_URL`, `JWT_SECRET_KEY`, Razorpay keys, SMTP, `CORS_ORIGINS`.
- Frontend (Vercel): `VITE_API_URL` (= live backend URL), `VITE_GOOGLE_CLIENT_ID`.
