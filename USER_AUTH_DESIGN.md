# Phase 2 — User Authentication Design (Email + Phone + Google)

> **DESIGN ONLY. No code written.** Awaiting approval on schema changes + new dependencies
> before Phase 3. Companion to `USER_AUTH_CHECKOUT_TASK.md`.

---

## 1. Identity model & schema changes (⚠️ needs approval)

Signup/login supports **email + password**, **phone + password**, and **Google**. The current
`users` table has `username (unique, NOT NULL)`, `email (unique, NOT NULL)`, `hashed_password (NOT NULL)`,
and **no** `phone`/`google_id`/`is_verified`. To support all three methods we need:

| Change | Column | Why | Affects existing data? |
|--------|--------|-----|------------------------|
| **ADD** | `phone VARCHAR(20) UNIQUE NULL` (indexed) | phone+password login | No (new, null for existing) |
| **ADD** | `google_id VARCHAR(255) UNIQUE NULL` (indexed) | link Google accounts | No |
| **ADD** | `is_verified BOOLEAN NOT NULL DEFAULT false` | email/phone verification flag | No (defaults false; admin set true) |
| **ALTER** | `hashed_password` → **nullable** | Google-only users have no password | No (admin keeps its hash) |
| **ALTER** | `username` → **nullable** | customers have no username (admins keep theirs) | No (widening only) |

> **Decision needed — email-required vs phone-only:**
> - **Recommended (Option 1):** keep **`email` NOT NULL** — every account has an email (Google always
>   provides one; phone signups also enter an email). Reason: order receipts, Razorpay, Shiprocket,
>   and password reset all need an email. Phone becomes a *second* login identifier.
> - **Option 2 (phone-only accounts):** also make `email` **nullable** so someone can register with
>   only a phone. Costs: phone-only users get **no email receipts/reset** (need SMS later).
>
> I recommend **Option 1**. Please confirm.

All changes ship as **one Alembic migration** `0002_user_auth_fields` (additive + widening only — safe,
no data loss). Admin row updated to `is_verified=true` in the same migration.

---

## 2. Backend APIs (new router `app/api/routes/user_auth.py`, prefix `/api/auth`)

| Method | Path | Body | Returns |
|--------|------|------|---------|
| POST | `/api/auth/register` | `{email, phone?, password, full_name?}` | `{access_token, refresh_token, token_type, user}` (auto-login) |
| POST | `/api/auth/login` | `{identifier, password}` (identifier = email **or** phone) | `{access_token, refresh_token, token_type, user}` |
| POST | `/api/auth/refresh` | `{refresh_token}` | `{access_token, token_type}` |
| GET | `/api/auth/me` | — (Bearer) | current customer profile |
| GET | `/api/auth/me/orders` | — (Bearer) | this user's orders |
| POST | `/api/auth/forgot-password` | `{email}` | always `200` (no account-existence leak) → emails reset link |
| POST | `/api/auth/reset-password` | `{token, new_password}` | `{message}` |
| POST | `/api/auth/google` | `{credential}` (Google ID token) | `{access_token, refresh_token, token_type, user}` |

- **Reuses** existing `security.py` (bcrypt + `create_access_token(sub, role)` + `create_refresh_token`).
- New users get the seeded **`user`** role. Email/phone uniqueness → `409` on duplicate.
- **Rate-limited** (reuse `slowapi`): register/login `10/min`, forgot-password `5/min`.
- Register sends the existing **welcome email**; password reset uses the **already-written**
  `email_service.send_password_reset_email(...)`.
- New schemas in `app/schemas/user_auth.py` (UserRegister/Login/Out/Token/Forgot/Reset/Google).
- **Admin auth untouched** — `/api/admin/login`, `get_current_admin`, admin panel all unchanged.

## 3. JWT flow
- Customer access token: `sub = user.id`, `role = "user"`, `type = "access"`, 30-min expiry (existing config).
- Refresh token: 7-day, `type="refresh"` (existing).
- New dependency `get_current_customer` = active user (used by `/me`, `/me/orders`). Because
  `get_current_admin` requires `role=="admin"`, **customer tokens can never reach admin endpoints.**
- **Frontend stores customer tokens under different keys** (`user_token`, `user_refresh_token`) — fully
  isolated from `admin_token`.

## 4. Password-reset flow (no new table)
1. `POST /forgot-password {email}` → if user exists, create a **signed JWT** (`type="password_reset"`,
   `sub=user.id`, 30-min expiry) and email a link: `${FRONTEND_URL}/reset-password?token=...`.
2. User opens link → frontend `/reset-password` page → enters new password.
3. `POST /reset-password {token, new_password}` → verify token type+expiry → `hash_password` → save.
   - Uses a **signed token (stateless)** → **no DB table, no migration.**

## 5. Google OAuth flow
- **Frontend:** Google Identity Services button → returns a `credential` (Google **ID token** JWT).
- **Backend `/api/auth/google`:** verify the ID token with **`google-auth`** (checks signature + audience
  = our `GOOGLE_CLIENT_ID`), extract `email`, `sub` (→ `google_id`), `name`.
  - Find user by `google_id`, else by `email` (link it), else **create** (role `user`, `is_verified=true`,
    `hashed_password=NULL`). Return our JWT.
- **New dependency (backend):** `google-auth`.
- **New config:** `GOOGLE_CLIENT_ID` (backend, to verify audience) + `VITE_GOOGLE_CLIENT_ID` (frontend).
- **Frontend dependency option:** `@react-oauth/google` (clean React wrapper) **or** the raw GIS script
  (no npm dep). I recommend `@react-oauth/google` — small, well-maintained. (Approval needed: new npm dep.)
- **You'll provide later (Phase 7):** a Google Cloud **OAuth 2.0 Client ID (Web)** with authorized
  JS origins (`http://localhost:5173` for dev + your Vercel domain for prod). I'll guide you then.

## 6. Order ↔ user linkage (backwards-compatible)
- `create_pending_order(...)` gains an **optional** `user_id` param; `POST /api/checkout/create-order`
  gains an **optional** auth dependency — if a customer token is present, the order's `user_id` is set.
- **Guest checkout still works** if not logged in (user_id stays NULL). No migration (`orders.user_id`
  already exists). `GET /api/auth/me/orders` then lists a customer's orders.

## 7. Frontend changes (`WildBook/`)
- **`AuthContext`** (customer): `register`, `login`, `googleLogin`, `logout`, `user`, token + auto-refresh.
  Tokens in `localStorage` under `user_*` keys.
- **Auth modal** (`components/Auth/`): `LOGIN | SIGN UP` tabs + Forgot-password view + Google button.
  Themed like the existing `AdminLogin` card.
- **New routes** in `App.tsx`: `/reset-password` (reads `?token=`), `/account` (My Orders via
  `/api/auth/me/orders`). Additive — existing routes untouched.
- **Checkout gate (Phase 5):** when not logged in, the Cart "Proceed to Checkout" / `/checkout` shows
  the **auth modal** first; after success → continue to Address → Razorpay. Checkout prefills
  name/email/phone from profile and sends the user token to `create-order`.
- **Navbar:** small Login / Account / Logout entry (additive).

## 8. New dependencies summary (⚠️ approval)
- **Backend:** `google-auth` (Google ID-token verification). *(Email/phone phases need none.)*
- **Frontend:** `@react-oauth/google` (or use raw GIS script — no dep). My recommendation: the npm package.
- **Config/env:** `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`, `FRONTEND_URL` (for reset links).

## 9. Migration plan
- One Alembic revision `0002_user_auth_fields`: add `phone`, `google_id`, `is_verified`; widen
  `hashed_password`, `username` (and `email` only if Option 2). Add unique indexes for `phone`,
  `google_id`. Set existing admin `is_verified=true`. Reversible `downgrade()` provided.
- Run `alembic upgrade head` on local now; the later hosted-Postgres migration carries it automatically.

## 10. Build order (each phase = test + your approval)
- **P3** backend: schema migration + register/login/refresh/me/me-orders (email+phone). 
- **P4** frontend: AuthContext + auth modal (login/signup) + Navbar entry.
- **P5** gate checkout + link order to user.
- **P6** forgot/reset password (backend + `/reset-password` page).
- **P7** Google login (backend `/google` + frontend button + your Google Client ID).

---

## ✅ Approvals needed before Phase 3
1. **Schema changes** in §1 (add `phone`, `google_id`, `is_verified`; nullable `hashed_password`,
   `username`) via Alembic migration `0002`. **Approve?**
2. **Email policy:** Option 1 (email required — recommended) or Option 2 (allow phone-only)?
3. **New deps:** backend `google-auth`, frontend `@react-oauth/google`. **Approve?** (only needed by P7)
4. Confirm **`/api/auth/*`** route shapes in §2.