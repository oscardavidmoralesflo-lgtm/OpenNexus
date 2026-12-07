import asyncio
import logging

from fastapi import HTTPException
from sqlalchemy import select

from ..database import new_session
from ..models import WhatsAppCloudChannel
from .whatsapp_coexistence import refresh_connection


logger = logging.getLogger(__name__)


async def check_cloud_connections() -> None:
    with new_session() as db:
        channel_ids = db.scalars(select(WhatsAppCloudChannel.id).where(
            WhatsAppCloudChannel.status == "connected", WhatsAppCloudChannel.is_enabled.is_(True),
            WhatsAppCloudChannel.encrypted_access_token.is_not(None), WhatsAppCloudChannel.phone_number_id != "",
        )).all()
    for channel_id in channel_ids:
        try:
            with new_session() as db:
                channel = db.get(WhatsAppCloudChannel, channel_id)
                if channel and channel.is_enabled and channel.status == "connected":
                    await refresh_connection(db, channel)
        except HTTPException:
            # A transient Graph error leaves the channel in its last known state.
            logger.info("Could not verify WhatsApp Cloud connection %s", channel_id)
        except Exception:
            logger.exception("WhatsApp Cloud connection check failed for %s", channel_id)


async def watch_cloud_connections() -> None:
    while True:
        await asyncio.sleep(5 * 60)
        try:
            await check_cloud_connections()
        except Exception:
            logger.exception("Could not run the WhatsApp Cloud connection checks")
