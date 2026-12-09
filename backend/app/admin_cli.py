import argparse

from sqlalchemy import select

from .db import SessionLocal
from .models import User


def main() -> None:
    parser = argparse.ArgumentParser(description="Manage FloraScan administrator access.")
    commands = parser.add_subparsers(dest="command", required=True)
    promote = commands.add_parser("promote", help="Grant administrator access to an existing account.")
    promote.add_argument("email")
    args = parser.parse_args()

    if args.command == "promote":
        with SessionLocal() as db:
            user = db.scalar(
                select(User).where(
                    User.email == args.email.strip().lower(),
                    User.deleted_at.is_(None),
                )
            )
            if user is None:
                parser.error(f"No active account found for {args.email!r}.")
            if user.is_admin:
                print(f"{user.email} is already an administrator.")
                return
            user.is_admin = True
            db.commit()
            print(f"Administrator access granted to {user.email}.")


if __name__ == "__main__":
    main()
