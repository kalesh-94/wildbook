"""Admin video management: list, add, update, remove."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.audit import write_audit_log
from app.core.database import get_db
from app.core.deps import client_ip, get_current_admin
from app.models.content import Video
from app.models.user import User
from app.schemas.content import VideoCreate, VideoOut, VideoUpdate

router = APIRouter(prefix="/api/admin/videos", tags=["admin-videos"])


@router.get("", response_model=List[VideoOut])
def list_all(db: Session = Depends(get_db), _: User = Depends(get_current_admin)):
    return db.query(Video).order_by(Video.sort_order, Video.id).all()


@router.post("", response_model=VideoOut, status_code=status.HTTP_201_CREATED)
def add_video(
    payload: VideoCreate,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    video = Video(**payload.model_dump())
    db.add(video)
    db.commit()
    db.refresh(video)
    write_audit_log(
        db, action="video.create", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="video", entity_id=video.id, ip_address=client_ip(request),
    )
    return video


@router.put("/{video_id}", response_model=VideoOut)
def update_video(
    video_id: int,
    payload: VideoUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    video = db.get(Video, video_id)
    if video is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(video, field, value)
    db.commit()
    db.refresh(video)
    return video


@router.delete("/{video_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_video(
    video_id: int,
    request: Request,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    video = db.get(Video, video_id)
    if video is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Video not found")
    db.delete(video)
    db.commit()
    write_audit_log(
        db, action="video.delete", actor_user_id=admin.id, actor_label=admin.username,
        entity_type="video", entity_id=video_id, ip_address=client_ip(request),
    )
