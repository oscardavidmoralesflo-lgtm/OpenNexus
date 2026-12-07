import uuid
from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import and_, case, func, null, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Client, Conversation, Message, User, WhatsAppChannel, WhatsAppCloudChannel, now_utc


router = APIRouter(prefix="/whatsapp-monitor", tags=["WhatsApp"])


class LineHealth(BaseModel):
    id: uuid.UUID
    client_id: uuid.UUID
    client_name: str
    kind: Literal["whatsapp", "whatsapp-cloud"]
    label: str | None
    phone_number: str | None
    status: str
    disconnected_at: datetime | None
    last_inbound_at: datetime | None = None
    last_delivery_at: datetime | None = None
    last_failure_at: datetime | None = None
    failed_receipts: int = 0


@router.get("", response_model=list[LineHealth])
def monitor(
    response: Response, client_id: uuid.UUID | None = None, db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Return a client's lines, or only lines with alerts in the agency overview."""
    response.headers["Cache-Control"] = "no-store"
    agency_id = user.agency_id
    if client_id and not db.scalar(select(Client.id).where(Client.id == client_id, Client.agency_id == agency_id)):
        raise HTTPException(status_code=404, detail="Client not found")

    cutoff = now_utc() - timedelta(hours=24)
    inbound = {}
    if client_id:
        line_id = func.coalesce(Conversation.whatsapp_channel_id, Conversation.whatsapp_cloud_channel_id)
        inbound = dict(db.execute(
            select(line_id, func.max(Message.created_at))
            .join(Message, Message.conversation_id == Conversation.id)
            .where(Conversation.agency_id == agency_id, Conversation.client_id == client_id,
                   line_id.is_not(None), Message.role == "user", Message.kind == "message",
                   Message.is_historical.is_(False), Message.external_message_id.is_not(None))
            .group_by(line_id)
        ).all())

    result = []
    for model, kind in ((WhatsAppChannel, "whatsapp"), (WhatsAppCloudChannel, "whatsapp-cloud")):
        query = (
            select(model, Client.name)
            .join(Client, and_(Client.id == model.client_id, Client.agency_id == agency_id))
            .where(model.agency_id == agency_id)
            .order_by(Client.name, model.created_at)
        )
        if client_id:
            query = query.where(model.client_id == client_id)
        lines = db.execute(query).all()
        cloud_stats = {}
        if kind == "whatsapp-cloud" and lines:
            channel_ids = [line.id for line, _ in lines]
            # Older messages have a status but lack a receipt timestamp.
            receipt_at = func.coalesce(Message.delivery_status_at, Message.created_at)
            failed = and_(Message.delivery_status == "failed", receipt_at >= cutoff)
            delivered = Message.delivery_status.in_(("delivered", "read"))
            cloud_stats = {
                line_id: (last_failure, count, last_delivery)
                for line_id, last_failure, count, last_delivery in db.execute(
                    select(Conversation.whatsapp_cloud_channel_id, func.max(case((failed, receipt_at))),
                           func.count().filter(failed), func.max(case((delivered, receipt_at))) if client_id else null())
                    .join(Message, Message.conversation_id == Conversation.id)
                    .where(Conversation.agency_id == agency_id, Conversation.whatsapp_cloud_channel_id.in_(channel_ids),
                           Message.kind == "message", Message.is_historical.is_(False),
                           or_(failed, delivered) if client_id else failed)
                    .group_by(Conversation.whatsapp_cloud_channel_id)
                )
            }

        for line, client_name in lines:
            disconnected_at = None
            last_failure = None
            last_delivery = None
            count = 0
            if kind == "whatsapp":
                disconnected_at = line.connection_lost_at
                if not disconnected_at and line.last_connected_at and line.is_enabled and line.status in {"error", "reconnecting"}:
                    disconnected_at = line.updated_at
                if line.last_send_failed_at and line.last_send_failed_at >= cutoff:
                    last_failure = line.last_send_failed_at
                last_delivery = line.last_delivery_at
            else:
                if line.last_connected_at and line.status != "connected" and line.last_error:
                    disconnected_at = line.updated_at
                last_failure, count, last_delivery = cloud_stats.get(line.id, (None, 0, None))
            if client_id is None and not (disconnected_at or last_failure):
                continue
            result.append(LineHealth(
                id=line.id, client_id=line.client_id, client_name=client_name, kind=kind,
                label=line.label or line.display_name, phone_number=line.phone_number, status=line.status,
                disconnected_at=disconnected_at, last_inbound_at=inbound.get(line.id),
                last_delivery_at=last_delivery if client_id else None, last_failure_at=last_failure, failed_receipts=count,
            ))
    return result
