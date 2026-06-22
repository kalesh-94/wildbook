"""Admin user management: view, disable/enable, delete."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.database import get_db
from app.core.deps import client_ip, get_current_admin
from app.models.user import User

router = APIRouter(prefix="/api/admin/users", tags=["admin-users"])


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    full_name: Optional[str] = None
    role: str
    is_active: bool

    @classmethod
    def from_user(cls, u: User) -> "UserOut":
        return cls(
            id=u.id, username=u.username, email=u.email,
            full_name=u.full_name, role=u.role.name, is_active=u.is_active,
        )


class UserActiveUpdate(BaseModel):
    is_active: bool


@router.get("", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    users = db.query(User).order_by(User.id).all()
    return [UserOut.from_user(u) for u in users]


@router.put("/{user_id}/active", response_model=UserOut)
def set_user_active(
    user_id: int,
    payload: UserActiveUpdate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    if user_id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot disable your own account")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    write_audit_log(
        db, action="user.set_active", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="user", entity_id=user_id, ip_address=client_ip(request),
        detail={"is_active": payload.is_active},
    )
    return UserOut.from_user(user)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    if user_id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot delete your own account")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    db.delete(user)
    db.commit()
    write_audit_log(
        db, action="user.delete", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="user", entity_id=user_id, ip_address=client_ip(request),
    )
