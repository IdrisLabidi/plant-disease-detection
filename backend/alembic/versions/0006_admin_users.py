"""add administrator role to users"""

import sqlalchemy as sa

from alembic import op

revision = "0006_admin_users"
down_revision = "0005_user_avatar"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("is_admin", sa.Boolean(), server_default=sa.false(), nullable=False),
    )


def downgrade() -> None:
    op.drop_column("users", "is_admin")
