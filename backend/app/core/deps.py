"""Reusable FastAPI dependencies: DB session, current admin, role guard."""
from typing import Callable

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import ACCESS_TOKEN_TYPE, decode_token_safe
from app.models.user import User

# tokenUrl must match the admin login route so Swagger's "Authorize" works.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/admin/login")

_CREDENTIALS_EXC = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    payload = decode_token_safe(token)
    if not payload or payload.get("type") != ACCESS_TOKEN_TYPE:
        raise _CREDENTIALS_EXC

    subject = payload.get("sub")
    if subject is None:
        raise _CREDENTIALS_EXC

    try:
        user_id = int(subject)
    except (TypeError, ValueError):
        raise _CREDENTIALS_EXC

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise _CREDENTIALS_EXC
    return user


def require_role(*allowed_roles: str) -> Callable[..., User]:
    """Dependency factory that enforces the current user holds one of the roles."""

    def _checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.name not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return current_user

    return _checker


# Convenience dependency for admin-only endpoints.
def get_current_admin(current_user: User = Depends(require_role("admin"))) -> User:
    return current_user


def client_ip(request: Request) -> str:
    """Best-effort client IP, honouring a single proxy hop (X-Forwarded-For)."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
