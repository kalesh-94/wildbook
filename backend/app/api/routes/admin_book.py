"""Admin book management: view + partial update (pricing, stock, description...)."""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.database import get_db
from app.core.deps import client_ip, get_current_admin
from app.models.book import Book
from app.models.user import User
from app.schemas.book import BookOut, BookUpdate
from app.services import order_service

router = APIRouter(prefix="/api/admin/book", tags=["admin-book"])


@router.get("", response_model=BookOut)
def get_book(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    book = order_service.get_active_book(db) or db.query(Book).order_by(Book.id).first()
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No book found")
    return book


@router.put("/{book_id}", response_model=BookOut)
def update_book(
    book_id: int,
    payload: BookUpdate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    book = db.get(Book, book_id)
    if book is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Book not found")

    changes = payload.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(book, field, value)
    db.commit()
    db.refresh(book)

    write_audit_log(
        db, action="book.update", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="book", entity_id=book.id, ip_address=client_ip(request),
        detail={"fields": list(changes.keys())},
    )
    return book
