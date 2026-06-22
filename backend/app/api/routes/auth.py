"""Admin authentication: login (form-urlencoded), token refresh, profile.

The login route lives at /api/admin/login to match the existing AdminLogin.tsx,
which POSTs application/x-www-form-urlencoded {username, password} and stores
the returned access_token.
"""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import JWTError
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.database import get_db
from app.core.deps import client_ip, get_current_admin
from app.core.rate_limit import limiter
from app.core.security import (
    REFRESH_TOKEN_TYPE,
    create_access_token,
    create_refresh_token,
    decode_token,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import AccessToken, AdminProfile, Token, TokenRefreshRequest

router = APIRouter(prefix="/api/admin", tags=["admin-auth"])


def _authenticate(db: Session, username: str, password: str) -> User | None:
    user = db.query(User).filter(User.username == username).first()
    if not user or not user.is_active:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user


@router.post("/login", response_model=Token)
@limiter.limit("10/minute")
def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    user = _authenticate(db, form_data.username, form_data.password)
    if user is None:
        write_audit_log(
            db, action="admin.login.failed", actor_label=form_data.username,
            ip_address=client_ip(request), detail={"username": form_data.username},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    write_audit_log(
        db, action="admin.login.success", actor_user_id=user.id,
        actor_label=user.username, ip_address=client_ip(request),
    )
    return Token(
        access_token=create_access_token(subject=str(user.id), role=user.role.name),
        refresh_token=create_refresh_token(subject=str(user.id)),
    )


@router.post("/refresh", response_model=AccessToken)
@limiter.limit("30/minute")
def refresh_token(request: Request, body: TokenRefreshRequest, db: Session = Depends(get_db)):
    try:
        payload = decode_token(body.refresh_token)
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    if payload.get("type") != REFRESH_TOKEN_TYPE:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    try:
        user_id = int(payload.get("sub"))
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")

    return AccessToken(access_token=create_access_token(subject=str(user.id), role=user.role.name))


@router.get("/me", response_model=AdminProfile)
def me(current_admin: User = Depends(get_current_admin)):
    return AdminProfile(
        id=current_admin.id,
        username=current_admin.username,
        email=current_admin.email,
        full_name=current_admin.full_name,
        role=current_admin.role.name,
    )
