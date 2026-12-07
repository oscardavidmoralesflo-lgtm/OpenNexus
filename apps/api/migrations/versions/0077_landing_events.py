"""Measure first-party landing activity."""
import sqlalchemy as sa
from alembic import op

revision = "0077_landing_events"
down_revision = "0076_whatsapp_monitor"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("landing_events",
                    sa.Column("id", sa.Uuid(), primary_key=True),
                    sa.Column("agency_id", sa.Uuid(), sa.ForeignKey("agencies.id", ondelete="CASCADE"), nullable=False),
                    sa.Column("visitor_id", sa.Uuid(), nullable=False),
                    sa.Column("kind", sa.String(20), nullable=False),
                    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_landing_agency_time", "landing_events", ["agency_id", "created_at"])


def downgrade():
    op.drop_table("landing_events")

