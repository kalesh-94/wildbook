"""Admin gallery management: list, upload image (multipart), edit, delete."""
from typing import List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.database import get_db
from app.core.deps import client_ip, get_current_admin
from app.models.content import GalleryImage
from app.models.user import User
from app.schemas.content import GalleryOut, GalleryUpdate
from app.services.storage import get_storage

router = APIRouter(prefix="/api/admin/gallery", tags=["admin-gallery"])

_ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
_MAX_BYTES = 8 * 1024 * 1024  # 8 MB


@router.get("", response_model=List[GalleryOut])
def list_all(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    return db.query(GalleryImage).order_by(GalleryImage.sort_order, GalleryImage.id).all()


@router.post("", response_model=GalleryOut, status_code=status.HTTP_201_CREATED)
async def upload_image(
    request: Request,
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    location: Optional[str] = Form(None),
    category: Optional[str] = Form(None),
    sort_order: int = Form(0),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    if file.content_type not in _ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Unsupported image type")

    data = await file.read()
    if len(data) > _MAX_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Image too large (max 8MB)")

    stored = get_storage().save(
        data=data, filename=file.filename or "image", content_type=file.content_type, folder="gallery"
    )
    img = GalleryImage(
        title=title, location=location, category=category,
        image_url=stored.url, storage_key=stored.key, sort_order=sort_order,
    )
    db.add(img)
    db.commit()
    db.refresh(img)

    write_audit_log(
        db, action="gallery.upload", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="gallery", entity_id=img.id, ip_address=client_ip(request),
    )
    return img


@router.put("/{image_id}", response_model=GalleryOut)
def update_image(
    image_id: int,
    payload: GalleryUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    img = db.get(GalleryImage, image_id)
    if img is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(img, field, value)
    db.commit()
    db.refresh(img)
    return img


@router.delete("/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_image(
    image_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    img = db.get(GalleryImage, image_id)
    if img is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")
    if img.storage_key:
        get_storage().delete(img.storage_key)
    db.delete(img)
    db.commit()
    write_audit_log(
        db, action="gallery.delete", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="gallery", entity_id=image_id, ip_address=client_ip(request),
    )
