"""Admin content management: testimonials and FAQ CRUD, plus contact-message inbox."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.database import get_db
from app.core.deps import client_ip, get_current_admin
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
    TestimonialReorder,
    TestimonialUpdate,
)

router = APIRouter(prefix="/api/admin", tags=["admin-content"])


# ---------------- Testimonials ----------------
@router.get("/testimonials", response_model=List[TestimonialOut])
def list_testimonials(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    return db.query(Testimonial).order_by(Testimonial.sort_order, Testimonial.id).all()


@router.post("/testimonials", response_model=TestimonialOut, status_code=status.HTTP_201_CREATED)
def create_testimonial(payload: TestimonialCreate, db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    data = payload.model_dump()
    if "sort_order" not in payload.model_fields_set:
        # No position given: add at the end of the current order.
        max_order = db.query(func.max(Testimonial.sort_order)).scalar()
        data["sort_order"] = 0 if max_order is None else max_order + 1
    obj = Testimonial(**data)
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return obj


# Declared before `/testimonials/{tid}` so "reorder" isn't parsed as an id.
@router.put("/testimonials/reorder", response_model=List[TestimonialOut])
def reorder_testimonials(
    request: Request,
    payload: TestimonialReorder,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Set the website display order; `ids` lists reviews first-to-last.

    Forgiving by design: ids deleted in the meantime are ignored, and reviews
    missing from the list (e.g. posted by a visitor while the admin was
    arranging) keep their relative order after the listed ones — so a save never
    fails just because a new review arrived.
    """
    if len(set(payload.ids)) != len(payload.ids):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Duplicate review ids in order")

    current = db.query(Testimonial).order_by(Testimonial.sort_order, Testimonial.id).all()
    by_id = {t.id: t for t in current}
    listed = [by_id[i] for i in payload.ids if i in by_id]
    listed_ids = {t.id for t in listed}
    rest = [t for t in current if t.id not in listed_ids]
    for position, t in enumerate(listed + rest):
        t.sort_order = position
    db.commit()

    write_audit_log(
        db, action="testimonial.reorder", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="testimonial", ip_address=client_ip(request),
        detail={"order": [t.id for t in listed]},
    )
    return db.query(Testimonial).order_by(Testimonial.sort_order, Testimonial.id).all()


@router.put("/testimonials/{tid}", response_model=TestimonialOut)
def update_testimonial(
    tid: int,
    request: Request,
    payload: TestimonialUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    obj = db.get(Testimonial, tid)
    if obj is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Testimonial not found")
    changes = payload.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)

    write_audit_log(
        db, action="testimonial.update", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="testimonial", entity_id=tid, ip_address=client_ip(request),
        detail={"fields": sorted(changes)},
    )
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
