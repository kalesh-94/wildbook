"""Customer authentication: register, login (email/phone), refresh, profile,
order history, forgot/reset password, and Google login.

Separate from admin auth (`/api/admin/*`) — admin endpoints and the admin panel
are untouched. Customer tokens carry role "user", so they can never reach
admin-only endpoints (which require role "admin").
"""
import logging
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from jose import JWTError
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.config import settings
from app.core.database import get_db
from app.core.deps import client_ip, get_current_customer
from app.core.rate_limit import limiter
from app.core.security import (
    PASSWORD_RESET_TYPE,
    REFRESH_TOKEN_TYPE,
    create_access_token,
    create_password_reset_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.order import Order
from app.models.user import Role, User
from app.schemas.user_auth import (
    AccessToken,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    GoogleLoginRequest,
    ResetPasswordRequest,
    TokenRefreshRequest,
    UpdateProfileRequest,
    UserLogin,
    UserOrderEvent,
    UserOrderItemOut,
    UserOrderOut,
    UserOrderTracking,
    UserOut,
    UserRegister,
    UserToken,
)
from app.services import email_service, order_service

logger = logging.getLogger("user-auth")
router = APIRouter(prefix="/api/auth", tags=["user-auth"])

_CUSTOMER_ROLE = "user"


def _get_customer_role(db: Session) -> Role:
    role = db.query(Role).filter(Role.name == _CUSTOMER_ROLE).first()
    if role is None:
        # Should exist via seed; create defensively so register never 500s.
        role = Role(name=_CUSTOMER_ROLE, description="Standard customer account")
        db.add(role)
        db.flush()
    return role


def _issue_tokens(user: User) -> dict:
    return {
        "access_token": create_access_token(subject=str(user.id), role=user.role.name),
        "refresh_token": create_refresh_token(subject=str(user.id)),
        "token_type": "bearer",
        "user": UserOut.model_validate(user),
    }


@router.post("/register", response_model=UserToken, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def register(
    request: Request,
    payload: UserRegister,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    email = str(payload.email).lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")
    if payload.phone and db.query(User).filter(User.phone == payload.phone).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this phone already exists")

    user = User(
        email=email,
        phone=payload.phone,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        role_id=_get_customer_role(db).id,
        is_active=True,
        is_verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    background_tasks.add_task(email_service.send_welcome_email, user.email, user.full_name or "there")
    write_audit_log(db, action="user.register", actor_user_id=user.id, actor_label=user.email,
                    ip_address=client_ip(request))
    return _issue_tokens(user)


@router.post("/login", response_model=UserToken)
@limiter.limit("10/minute")
def login(request: Request, payload: UserLogin, db: Session = Depends(get_db)):
    identifier = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(or_(User.email == identifier.lower(), User.phone == identifier))
        .first()
    )
    invalid = HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    if user is None or not user.is_active or not user.hashed_password:
        raise invalid
    if not verify_password(payload.password, user.hashed_password):
        raise invalid
    return _issue_tokens(user)


@router.post("/refresh", response_model=AccessToken)
@limiter.limit("30/minute")
def refresh(request: Request, body: TokenRefreshRequest, db: Session = Depends(get_db)):
    try:
        data = decode_token(body.refresh_token)
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    if data.get("type") != REFRESH_TOKEN_TYPE:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
    try:
        user_id = int(data.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    return AccessToken(access_token=create_access_token(subject=str(user.id), role=user.role.name))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_customer)):
    return current_user


@router.put("/me", response_model=UserOut)
def update_profile(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    """Update the logged-in user's profile (name / phone)."""
    if payload.full_name is not None:
        current_user.full_name = payload.full_name
    if payload.phone is not None:
        clash = (
            db.query(User)
            .filter(User.phone == payload.phone, User.id != current_user.id)
            .first()
        )
        if clash is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="That phone number is already in use")
        current_user.phone = payload.phone
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/change-password")
@limiter.limit("10/minute")
def change_password(
    request: Request,
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    """Change the logged-in user's password. Verifies the current password when
    the account has one (Google-only accounts can set one without it)."""
    if current_user.hashed_password:
        if not payload.current_password or not verify_password(
            payload.current_password, current_user.hashed_password
        ):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")

    current_user.hashed_password = hash_password(payload.new_password)
    # Stamp so outstanding password-reset links are invalidated too (see SEC-6).
    current_user.password_changed_at = datetime.now(timezone.utc)
    db.commit()
    write_audit_log(db, action="user.password_change", actor_user_id=current_user.id, actor_label=current_user.email,
                    ip_address=client_ip(request))
    return {"message": "Password changed successfully."}


@router.get("/me/orders", response_model=list[UserOrderOut])
def my_orders(current_user: User = Depends(get_current_customer), db: Session = Depends(get_db)):
    orders = (
        db.query(Order)
        .filter(Order.user_id == current_user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
    return [
        UserOrderOut(
            order_number=o.order_number,
            status=o.status.value,
            total_amount=o.total_amount,
            created_at=o.created_at,
            items=[
                UserOrderItemOut(title=i.title, quantity=i.quantity,
                                 unit_price=i.unit_price, line_total=i.line_total)
                for i in o.items
            ],
            history=[
                UserOrderEvent(status=h.status.value, note=h.note, created_at=h.created_at)
                for h in o.status_history
            ],
            tracking=UserOrderTracking(
                awb_code=o.shipment.awb_code,
                courier_name=o.shipment.courier_name,
                tracking_url=o.shipment.tracking_url,
            ) if o.shipment else None,
        )
        for o in orders
    ]


@router.post("/me/orders/{order_number}/cancel")
@limiter.limit("10/minute")
def cancel_my_order(
    request: Request,
    order_number: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    """Customer cancels their OWN order (scoped by user_id). Only before it ships."""
    order = (
        db.query(Order)
        .filter(Order.order_number == order_number, Order.user_id == current_user.id)
        .first()
    )
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    try:
        order_service.cancel_order(
            db, order, changed_by_user_id=current_user.id,
            reason="Cancelled by customer", background_tasks=background_tasks,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc))
    except Exception as exc:  # noqa: BLE001 - refund/gateway failure
        logger.exception("customer cancel failed for %s", order_number)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Could not cancel the order right now. Please try again or contact support.")
    write_audit_log(db, action="order.cancel.customer", actor_user_id=current_user.id,
                    actor_label=current_user.email, entity_type="order", entity_id=order_number,
                    ip_address=client_ip(request))
    return {"message": "Order cancelled. Your refund has been initiated."}


@router.post("/forgot-password")
@limiter.limit("5/minute")
def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    email = str(payload.email).lower().strip()
    user = db.query(User).filter(User.email == email).first()
    # Always return the same response — never reveal whether an account exists.
    if user and user.is_active:
        token = create_password_reset_token(subject=str(user.id))
        reset_link = f"{settings.frontend_url.rstrip('/')}/reset-password?token={token}"
        background_tasks.add_task(
            email_service.send_password_reset_email, user.email, user.full_name or "there", reset_link
        )
    return {"message": "If an account exists for that email, a reset link has been sent."}


@router.post("/reset-password")
@limiter.limit("10/minute")
def reset_password(request: Request, payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    try:
        data = decode_token(payload.token)
    except JWTError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset link")
    if data.get("type") != PASSWORD_RESET_TYPE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset link")
    try:
        user_id = int(data.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset link")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid reset link")

    # Single-use: reject a token issued at/before the last password change. A
    # successful reset stamps password_changed_at below, so replaying this same
    # link (or any older outstanding one) fails from then on.
    issued_at = data.get("iat")
    if user.password_changed_at is not None and issued_at is not None:
        if int(issued_at) <= int(user.password_changed_at.timestamp()):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset link")

    user.hashed_password = hash_password(payload.new_password)
    user.password_changed_at = datetime.now(timezone.utc)
    db.commit()
    write_audit_log(db, action="user.password_reset", actor_user_id=user.id, actor_label=user.email)
    return {"message": "Password updated successfully. You can now log in."}


@router.post("/google", response_model=UserToken)
@limiter.limit("20/minute")
def google_login(request: Request, payload: GoogleLoginRequest, db: Session = Depends(get_db)):
    if not settings.google_client_id:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Google login is not configured")
    # Lazy import so the rest of auth works even if google-auth isn't installed.
    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token as google_id_token
    except ImportError:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Google login is not available")

    try:
        info = google_id_token.verify_oauth2_token(
            payload.credential, google_requests.Request(), settings.google_client_id
        )
    except ValueError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Google credential")

    google_id = info.get("sub")
    email = (info.get("email") or "").lower().strip()
    name = info.get("name") or ""
    if not google_id or not email:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Google account missing email")

    user = db.query(User).filter(User.google_id == google_id).first()
    if user is None:
        user = db.query(User).filter(User.email == email).first()
        if user is None:
            user = User(
                email=email, full_name=name, google_id=google_id,
                role_id=_get_customer_role(db).id, is_active=True, is_verified=True,
            )
            db.add(user)
        else:
            user.google_id = google_id  # link Google to existing email account
            user.is_verified = True
    db.commit()
    db.refresh(user)
    write_audit_log(db, action="user.google_login", actor_user_id=user.id, actor_label=user.email,
                    ip_address=client_ip(request))
    return _issue_tokens(user)
