# Task: Implement User Authentication for Checkout (Safe, Step-by-Step)

> **STATUS: SPEC / PLAN ONLY. No code to be changed until Phase 1 is approved.**
> Related docs: `USER_AUTH_PLAN.md` (earlier outline), `daily-work/2026-06-25.md` (task sequencing).
> Agreed sequencing note: DB move to hosted PostgreSQL (Hostinger VPS) is planned *before/around*
> this; confirm whether auth is built on local or the migrated DB before Phase 3.

## Objective
Implement a production-ready authentication system for the existing e-commerce project **without
breaking any existing functionality**. Auth is required **only at Checkout** (Amazon/Flipkart/Zomato
style).

---

## ⚠️ IMPORTANT RULES (must follow)
1. **Do NOT immediately start modifying code.**
2. First, analyze & understand the complete existing project: backend structure, frontend structure,
   current DB models, existing tables, Alembic migrations, existing auth, checkout flow, cart flow,
   order flow, Razorpay integration, admin panel, current API routes.
3. Before suggesting changes, provide: existing DB schema, existing models, existing auth flow,
   current checkout flow, any dependencies that may be affected.
4. **Do NOT create new tables or modify existing tables immediately.**
5. If a new table / new column / schema modification is required → **STOP and ask first.** Explain:
   why it's needed, which files change, whether it affects existing data, whether an Alembic migration
   is required. **Wait for approval.**
6. Never remove or rename existing APIs, models, or fields unless absolutely necessary.
7. Preserve backward compatibility.
8. Implement incrementally; verify each step before the next.
9. If multiple approaches exist, explain pros/cons and ask me to choose before structural changes.

---

## Existing Tech Stack
- **Frontend:** React + TypeScript + Vite
- **Backend:** FastAPI + SQLAlchemy + Alembic + PostgreSQL (moving to hosted PostgreSQL later)
- **Auth:** JWT
- **Email:** SMTP (already configured)
- **Payments:** Razorpay
- **Shipping:** Shiprocket (future)
- **Deployment:** Frontend → Vercel · Backend → Hostinger VPS

---

## Authentication Flow

**When user clicks Checkout:**

- **If logged in:** `Checkout → Address → Review Order → Razorpay → Order Success`
- **If NOT logged in:** `Checkout → Show Authentication Modal (LOGIN | SIGN UP)`

### Login Screen
```
Welcome Back
Email or Phone Number
Password
[ Login ]
Forgot Password?
------------ OR ------------
Continue with Google
```
Supported login methods: **Email + Password**, **Phone + Password**, **Google Login**.

### Forgot Password
```
Forgot Password → Enter Email → Generate Secure Reset Token → Send Reset Email
→ User clicks reset link → Enter New Password → Password Updated
```
SMTP is already configured.

### Sign Up
```
Create Account
Email or Phone Number
Password
Confirm Password
[ Continue ]
------------ OR ------------
Continue with Google
```
No country selector.

### Google Login (OAuth)
```
Google → Choose Account → Backend verifies token → Create user if not exists
→ Generate JWT → Login Successful
```

---

## User Model
Before modifying the existing `User` model: **inspect the current schema first.**
If additional fields are required (e.g. `phone`, `google_id`, `password_hash`, `is_verified`),
explain why each is needed and **ask for approval before modifying the schema.**

> Known starting point (to be re-verified in Phase 1): `users` currently has
> `id, username, email, hashed_password, full_name, is_active, role_id, timestamps` — it has **no
> `phone`, `google_id`, or `is_verified`** today. Those would be **new columns → require approval +
> Alembic migration** under the rules above.

---

## Desired Checkout Flow
```
Add To Cart → Checkout → Login / Register (if required) → Address → Review Order
→ Razorpay → Order Success → My Orders
```

---

## Development Process (work in this exact order, approval gate after each phase)

### Phase 1 — Analyze
Analyze the project. **Do not modify anything.** Report findings. **Wait for approval.**

### Phase 2 — Design
Design the auth architecture. Explain: APIs, DB changes (if any), frontend changes, JWT flow,
Google OAuth flow, password-reset flow. **Wait for approval.**

### Phase 3 — Backend auth
Implement backend authentication. Test. **Wait for approval.**

### Phase 4 — Frontend auth UI
Implement frontend authentication UI. Test. **Wait for approval.**

### Phase 5 — Protect Checkout
Gate checkout behind auth. Test. **Wait for approval.**

### Phase 6 — Forgot Password
Implement forgot/reset password. Test. **Wait for approval.**

### Phase 7 — Google Login
Implement Google OAuth. Test. **Wait for approval.**

---

## General Requirements
- Production-ready coding standards; modular & maintainable.
- No breaking changes; explain every major decision before implementing.
- Ask for confirmation before DB schema changes or new dependencies.

---

## Anticipated decisions/dependencies to raise (per rules — NOT yet actioned)
These are flagged now so we surface them at Phase 2 (each needs explicit approval):
- **New columns on `users`:** `phone` (phone login), `google_id` (Google OAuth), `is_verified`
  (email/phone verification) → **Alembic migration required.** (`hashed_password` already exists.)
- **New dependency for Google OAuth:** e.g. `google-auth` (verify Google ID token) + Google Cloud
  OAuth Client ID/Secret in env/config.
- **Password reset tokens:** signed short-lived JWT (no new table) vs a `password_reset_tokens`
  table — recommend signed JWT to avoid a migration.
- **Phone login uniqueness/validation** rules (format, OTP vs password-only).
- **Token storage on frontend:** separate keys from `admin_token` to keep admin & customer sessions
  isolated.
- **Checkout gating:** login required vs guest-checkout-allowed fallback.

---

## Next action
Awaiting go-ahead to begin **Phase 1 (analyze & report only, no changes)** — and confirmation of
whether to build against the **local** DB or **after** the hosted-PostgreSQL migration.