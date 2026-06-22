# 🔐 Plan — Customer Accounts: Guest Cart + Login at Checkout (JWT)

> **STATUS: PLAN ONLY. No code changed.** Read-only analysis + implementation plan.
> Execute later, in phases, so nothing currently working breaks.

---

## 1. Is JWT *user* login already implemented? — **No (admin only)**

| Capability | Status |
|------------|--------|
| Admin JWT login (`/api/admin/login`) | ✅ Implemented |
| JWT **access + refresh** token helpers (`app/core/security.py`) | ✅ Exists (reusable) |
| `users` + `roles` tables, bcrypt hashing | ✅ Exist |
| `get_current_user` dependency (works for any active user) | ✅ Exists (`app/core/deps.py`) |
| `orders.user_id` nullable FK (link order → account) | ✅ Exists, currently always NULL (guest) |
| **Customer register / login / forgot-password routes** | ❌ Missing |
| **Order ↔ user linkage at checkout** | ❌ Missing |
| **`GET my orders` history endpoint** | ❌ Missing |
| **Frontend login/register pages + auth state** | ❌ Missing |

**Conclusion:** ~50% of the backend plumbing already exists. We need customer-facing
auth **routes**, the **order linkage**, and the **frontend flow**.

---

## 2. Yes — the Amazon/Flipkart-style flow you described is the right fit

```
Home → Browse → Add to Cart (NO login) → Cart → Proceed to Checkout
   → Login / Register  → Address → Payment → Order Created
```
This keeps the **guest cart** (current behavior) and only requires auth at the
**checkout** step. It does **not** change the existing admin login at all.

> Design decision to confirm: **require login at checkout** (recommended, matches your
> diagram) **vs allow guest checkout too**. The plan below assumes *login required at
> checkout*, but the backend can keep supporting guest orders (user_id NULL) as a
> fallback with one flag.

---

## 3. Backend plan (additive — no breaking changes)

### 3.1 New schemas — `app/schemas/user_auth.py`
```
UserRegister { name, email, password }      # password validated: min length, etc.
UserLogin    { email, password }
UserOut      { id, name, email }
UserToken    { access_token, refresh_token, token_type }
ForgotPasswordRequest { email }             # optional (phase 2)
ResetPasswordRequest  { token, new_password }
```

### 3.2 New routes — `app/api/routes/user_auth.py` (prefix `/api/auth`)
| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/auth/register` | Create user (role `user`) → return access+refresh (auto-login) |
| POST | `/api/auth/login` | Verify password → return access+refresh (JSON body, not form) |
| POST | `/api/auth/refresh` | New access token from refresh token |
| GET  | `/api/auth/me` | Current user profile |
| GET  | `/api/auth/me/orders` | This user's order history |
| POST | `/api/auth/forgot-password` | (phase 2) email a reset link |
| POST | `/api/auth/reset-password` | (phase 2) set new password via token |

- **Reuse** `app/core/security.py` (`hash_password`, `verify_password`,
  `create_access_token`, `create_refresh_token`) — already built for admin.
- `register` assigns the existing **`user`** role (seeded by `scripts/seed.py`).
- Enforce **unique email**; return 409 on duplicate.
- **Rate-limit** `register`/`login` (reuse `app/core/rate_limit.py`, e.g. `10/minute`).
- Register sends the existing **welcome email** (`email_service.send_welcome_email`).

### 3.3 Token roles & separation
- Access token already carries a `role` claim. Customer tokens get `role="user"`.
- `get_current_admin` already enforces `role == "admin"`, so **customers can never
  reach admin endpoints** — no change needed there.
- Add a convenience dep `get_current_customer = require_role("user")` if we want
  user-only endpoints (history). `get_current_user` (any active user) already exists.

### 3.4 Link the order to the logged-in user at checkout
- In `POST /api/checkout/create-order` ([checkout.py]): add an **optional** auth
  dependency. If a valid customer token is present, set `order.user_id` in
  `order_service.create_pending_order(...)` (add an optional `user_id` param — it's a
  nullable column, so guest orders still work).
- This is the **only change to the existing checkout path**, and it's backwards-compatible.

### 3.5 DB
- **No migration needed** — `users`, `roles`, and `orders.user_id` already exist.
- (Phase 2 only) password-reset tokens: either a short-lived signed JWT (no table) or a
  small `password_reset_tokens` table. Prefer **signed JWT** to avoid a migration.

---

## 4. Frontend plan (`WildBook/`)

### 4.1 New auth state
- New `AuthContext` (separate from admin) storing `user_token` + `refresh_token` in
  `localStorage` under **different keys** than `admin_token` (so admin & customer
  sessions never collide).
- A tiny `api` helper that attaches the user Bearer token and auto-refreshes on 401.

### 4.2 New pages/components
- `Login` + `Register` (single page with toggle) — themed like the existing
  `AdminLogin` card, reusing form styles.
- `Account` / `My Orders` page → calls `GET /api/auth/me/orders`.
- Routes in `App.tsx`: `/login`, `/register`, `/account` (additive).

### 4.3 Cart → Checkout gate (the core flow change)
- `Cart`'s **Proceed to Checkout** button:
  - If logged in → go straight to `/checkout` (current behavior).
  - If not → redirect to `/login?redirect=/checkout`; after success, return to checkout.
- `Checkout.tsx`: prefill name/email from the logged-in profile; send the user token on
  `create-order` so the order links to the account. **Existing guest behavior remains**
  if we keep guest checkout enabled.

### 4.4 Navbar
- Add a small **Login / Account** entry (and Logout) — additive, matches current navbar.

---

## 5. What will NOT change (safety guarantees)
- ✅ Admin login, admin dashboard, all admin endpoints — untouched.
- ✅ Razorpay flow, webhook, server-authoritative pricing — untouched (only an optional
  `user_id` gets attached).
- ✅ Existing guest orders in the DB stay valid (user_id stays NULL).
- ✅ No DB migration for phase 1.

---

## 6. Phased rollout
1. **Phase 1 (backend):** schemas + `/api/auth/register|login|refresh|me`, role `user`,
   rate limiting, welcome email. Ship behind no flag (new endpoints, nothing else changes).
2. **Phase 2 (order linkage):** optional auth on `create-order` + `GET /api/auth/me/orders`.
3. **Phase 3 (frontend):** AuthContext, Login/Register pages, Cart→checkout gate, Navbar,
   My Orders page.
4. **Phase 4 (optional):** forgot/reset password via email.

## 7. Testing plan
- Register → returns tokens; duplicate email → 409.
- Login wrong password → 401; correct → tokens.
- Customer token on admin endpoint → 403 (role guard).
- Logged-in checkout → order row has `user_id`; guest checkout still works (user_id NULL).
- `GET /api/auth/me/orders` returns only that user's orders.
- Refresh token issues a fresh access token; expired access → 401 then refresh recovers.

## 8. Decisions to confirm before building
1. **Login required at checkout**, or also allow **guest checkout**? (Plan assumes required, backend keeps guest capability.)
2. Include **forgot/reset password** now or later? (Recommend later — phase 4.)
3. Social login (Google) needed, or email+password only? (Recommend email+password only for now.)