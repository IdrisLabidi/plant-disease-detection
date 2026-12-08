"""add user profile avatar path"""

import sqlalchemy as sa

from alembic import op

revision = "0005_user_avatar"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("avatar_path", sa.String(length=1000), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "avatar_path")
