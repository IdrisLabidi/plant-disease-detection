"""add scan cloudinary url

Revision ID: 0004
"""

from alembic import op
import sqlalchemy as sa

revision = '0004'
down_revision = '0003_scans'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("scans", sa.Column("image_url", sa.String(length=1000), nullable=True))
    op.add_column("scans", sa.Column("mask_url", sa.String(length=1000), nullable=True))


def downgrade() -> None:
    op.drop_column("scans", "mask_url")
    op.drop_column("scans", "image_url")
