import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import new_session
from .services.conversation_state import resolve_idle_ai_conversations
from .services.audit import AuditTrailMiddleware
from .services.team_roles import enforce as enforce_role_policy
from .routers import (
    account,
    agency,
    agent_tests,
    booking,
    campaigns,
    pipeline,
    agent_tools,
    agents,
    audit,
    auth,
    client_report,
    billing,
    catalog,
    clients,
    conversations,
    dashboard,
    domains,
    industries,
    landing,
    integrations,
    mcp,
    mobile,
    phone,
    portal,
    providers,
    reports,
    sandbox,
    whatsapp,
    whatsapp_cloud,
    whatsapp_monitor,
    template_webhooks,
    whatsapp_cloud_webhook,
    widget,
    webchat,
    social,
    social_webhook,
    team,
    telegram,
)


settings = get_settings()
logger = logging.getLogger(__name__)

if settings.billing_enabled:
    # Plans and AI credit plug into the credential and usage seams.
    from .services.billing import install as install_billing
    install_billing()

AUTO_RESOLVE_SWEEP_SECONDS = 15 * 60


async def _auto_resolve_loop() -> None:
    """Close idle AI conversations on a timer, for as long as the app runs."""
    while True:
        await asyncio.sleep(AUTO_RESOLVE_SWEEP_SECONDS)
        try:
            with new_session() as db:
                closed = resolve_idle_ai_conversations(db, hours=get_settings().auto_resolve_after_hours)
            if closed:
                logger.info("Auto-resolved %d idle AI conversation(s)", closed)
        except Exception:  # noqa: BLE001 - a failed sweep must not stop the next one
            logger.exception("Auto-resolve sweep failed")


async def _follow_up_loop() -> None:
    """Send due follow-ups and apply pending resolutions on a timer. Phone
    calls whose end-of-call report never arrived are finished on the same
    timer."""
    from .services.booking import send_due_reminders
    from .services.campaigns import run_due_campaigns
    from .services.follow_ups import run_due
    from .services.phone_calls import reconcile_calls

    while True:
        await asyncio.sleep(max(5.0, get_settings().follow_up_sweep_seconds))
        try:
            with new_session() as db:
                await run_due(db)
        except Exception:  # noqa: BLE001 - a failed sweep must not stop the next one
            logger.exception("Follow-up sweep failed")
        try:
            with new_session() as db:
                await run_due_campaigns(db)
        except Exception:  # noqa: BLE001
            logger.exception("Campaign sweep failed")
        try:
            with new_session() as db:
                await send_due_reminders(db)
        except Exception:  # noqa: BLE001
            logger.exception("Appointment reminder sweep failed")
        try:
            with new_session() as db:
                await reconcile_calls(db)
        except Exception:  # noqa: BLE001
            logger.exception("Phone call reconciliation failed")


@asynccontextmanager
async def lifespan(_: FastAPI):
    from .services.social_worker import start_worker, stop_worker
    from .services.whatsapp_health import watch_cloud_connections
    start_worker()
    sweeper = asyncio.create_task(_auto_resolve_loop()) if settings.auto_resolve_after_hours > 0 else None
    follow_ups = asyncio.create_task(_follow_up_loop()) if settings.follow_up_sweep_seconds > 0 else None
    whatsapp_health = asyncio.create_task(watch_cloud_connections())
    try:
        yield
    finally:
        await stop_worker()
        for task in (sweeper, follow_ups, whatsapp_health):
            if task:
                task.cancel()


app = FastAPI(
    title="NexusChat API",
    description="API to manage agencies, clients and AI agents.",
    version="0.3.0",
    lifespan=lifespan,
    # Roles and the agency's two-step policy apply to every dashboard route.
    dependencies=[Depends(enforce_role_policy)],
)
# Every successful dashboard write lands in the agency's audit log.
app.add_middleware(AuditTrailMiddleware)
app.add_middleware(
    CORSMiddleware,
    # The configured frontend origin (a real domain in production) plus any
    # localhost/127.0.0.1 port, so changing WEB_PORT never breaks local dev.
    allow_origins=[settings.frontend_url],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["System"])
def health():
    return {"status": "ok"}


app.include_router(landing.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(team.public_router, prefix="/api")
app.include_router(team.router, prefix="/api")
app.include_router(audit.router, prefix="/api")
app.include_router(account.router, prefix="/api")
app.include_router(agency.router, prefix="/api")
app.include_router(clients.router, prefix="/api")
app.include_router(industries.router, prefix="/api")
app.include_router(agents.router, prefix="/api")
app.include_router(webchat.router, prefix="/api")
app.include_router(agent_tools.router, prefix="/api")
app.include_router(integrations.router, prefix="/api")
app.include_router(providers.router, prefix="/api")
app.include_router(catalog.router, prefix="/api")
app.include_router(conversations.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(sandbox.router, prefix="/api")
app.include_router(billing.router, prefix="/api")
app.include_router(billing.public_router, prefix="/api")
app.include_router(mobile.router, prefix="/api")
app.include_router(portal.router, prefix="/api")
app.include_router(whatsapp.router, prefix="/api")
app.include_router(whatsapp.internal_router, prefix="/api")
app.include_router(whatsapp_cloud.router, prefix="/api")
app.include_router(whatsapp_monitor.router, prefix="/api")
app.include_router(whatsapp_cloud_webhook.public_router, prefix="/api")
app.include_router(template_webhooks.router, prefix="/api")
app.include_router(template_webhooks.public_router, prefix="/api")
app.include_router(widget.router, prefix="/api")
app.include_router(domains.public_router, prefix="/api")
app.include_router(mcp.public_router, prefix="/api")
app.include_router(mcp.router, prefix="/api")
app.include_router(social.router, prefix="/api")
app.include_router(social_webhook.public_router, prefix="/api")
app.include_router(telegram.router, prefix="/api")
app.include_router(phone.router, prefix="/api")
app.include_router(phone.public_router, prefix="/api")
app.include_router(agent_tests.router, prefix="/api")
app.include_router(client_report.router, prefix="/api")
app.include_router(booking.router, prefix="/api")
app.include_router(campaigns.router, prefix="/api")
app.include_router(pipeline.router, prefix="/api")
