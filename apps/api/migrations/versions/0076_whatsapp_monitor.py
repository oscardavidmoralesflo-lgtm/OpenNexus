"""Track line incidents and the time of delivery receipts."""
import sqlalchemy as sa
from alembic import op

revision = "0076_whatsapp_monitor"
down_revision = "0075_contact_whatsapp_blocks"
branch_labels = None
depends_on = None


def upgrade():
    for field in ("connection_lost_at", "last_delivery_at", "last_send_failed_at"):
        op.add_column("whatsapp_channels", sa.Column(field, sa.DateTime(timezone=True), nullable=True))
    op.add_column("messages", sa.Column("delivery_status_at", sa.DateTime(timezone=True), nullable=True))


def downgrade():
    op.drop_column("messages", "delivery_status_at")
    for field in ("last_send_failed_at", "last_delivery_at", "connection_lost_at"):
        op.drop_column("whatsapp_channels", field)
