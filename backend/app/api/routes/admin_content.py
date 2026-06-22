"""Admin content management: testimonials and FAQ CRUD, plus contact-message inbox."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.models.contact import ContactMessage
from app.models.content import FAQ, Testimonial
from app.models.user import User
from app.schemas.contact import ContactOut
from app.schemas.content import (
    FAQCreate,
    FAQOut,
    FAQUpdate,
    TestimonialCreate,
    TestimonialOut,
    TestimonialUpdate,
)

router = APIRouter(prefix="/api/admin", tags=["admin-content"])


# ---------------- Testimonials ----------------
@router.get("/testimonials", response_model=List[TestimonialOut])
def list_testimonials(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    return db.query(Testimonial).order_by(Testimonial.sort_order, Testimonial.id).all()


@router.post("/testimonials", response_model=TestimonialOut, status_code=status.HTTP_201_CREATED)
def create_testimonial(payload: TestimonialCreate, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    obj = Testimonial(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.put("/testimonials/{tid}", response_model=TestimonialOut)
def update_testimonial(tid: int, payload: TestimonialUpdate, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    obj = db.get(Testimonial, tid)
    if obj is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Testimonial not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/testimonials/{tid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_testimonial(tid: int, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    obj = db.get(Testimonial, tid)
    if obj is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Testimonial not found")
    db.delete(obj)
    db.commit()


# ---------------- FAQ ----------------
@router.get("/faq", response_model=List[FAQOut])
def list_faq(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    return db.query(FAQ).order_by(FAQ.sort_order, FAQ.id).all()


@router.post("/faq", response_model=FAQOut, status_code=status.HTTP_201_CREATED)
def create_faq(payload: FAQCreate, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    obj = FAQ(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


@router.put("/faq/{fid}", response_model=FAQOut)
def update_faq(fid: int, payload: FAQUpdate, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    obj = db.get(FAQ, fid)
    if obj is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


@router.delete("/faq/{fid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_faq(fid: int, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    obj = db.get(FAQ, fid)
    if obj is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="FAQ not found")
    db.delete(obj)
    db.commit()


# ---------------- Contact messages (inbox) ----------------
@router.get("/contact-messages", response_model=List[ContactOut])
def list_contact_messages(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    return db.query(ContactMessage).order_by(ContactMessage.created_at.desc()).all()


@router.put("/contact-messages/{mid}/read", response_model=ContactOut)
def mark_message_read(mid: int, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    msg = db.get(ContactMessage, mid)
    if msg is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
    msg.is_read = True
    db.commit()
    db.refresh(msg)
    return msg
