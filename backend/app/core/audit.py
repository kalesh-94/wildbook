"""Audit logging helper.

`write_audit_log` records security-relevant actions. It NEVER raises into the
caller — an audit failure must not break the business operation, so problems
are swallowed (and would surface via normal logging).
"""
import json
import logging
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models.audit import AuditLog

logger = logging.getLogger("audit")


def write_audit_log(
    db: Session,
    *,
    action: str,
    actor_user_id: Optional[int] = None,
    actor_label: Optional[str] = None,
    entity_type: Optional[str] = None,
    entity_id: Optional[Any] = None,
    ip_address: Optional[str] = None,
    detail: Optional[dict] = None,
    commit: bool = True,
) -> None:
    try:
        entry = AuditLog(
            action=action,
            actor_user_id=actor_user_id,
            actor_label=actor_label,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            ip_address=ip_address,
            detail=json.dumps(detail, default=str) if detail else None,
        )
        db.add(entry)
        if commit:
            db.commit()
    except Exception:  # noqa: BLE001 - audit must never break the request
        logger.exception("Failed to write audit log for action=%s", action)
        db.rollback()
