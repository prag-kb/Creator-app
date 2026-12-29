"""Runs the SQL files in db/migrations that this database has not had yet."""

import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

MIGRATIONS_DIR = Path(__file__).parent / "migrations"


def database_url() -> str:
    # With --env-file the address is already set. Only a plain run reads .env.
    if "DATABASE_URL" not in os.environ:
        load_dotenv(Path(__file__).parent.parent / ".env")
    # A hosted database has a second, direct address, which is the one to migrate with.
    url = os.environ.get("DATABASE_URL_UNPOOLED") or os.environ.get("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is not set")
    return url


def pending_migrations(conn: psycopg.Connection) -> list[Path]:
    conn.execute(
        """CREATE TABLE IF NOT EXISTS schema_migrations (
             name       TEXT PRIMARY KEY,
             applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
           )"""
    )
    done = {name for (name,) in conn.execute("SELECT name FROM schema_migrations")}
    return [path for path in sorted(MIGRATIONS_DIR.glob("*.sql")) if path.name not in done]


def apply(conn: psycopg.Connection, path: Path) -> None:
    # One transaction for each file: a file that fails leaves nothing behind.
    with conn.transaction():
        conn.execute(path.read_text(encoding="utf-8"))
        conn.execute("INSERT INTO schema_migrations (name) VALUES (%s)", [path.name])
    print(f"applied {path.name}")


def main() -> None:
    # autocommit, so that conn.transaction() in apply() really commits each file.
    with psycopg.connect(database_url(), autocommit=True) as conn:
        pending = pending_migrations(conn)
        for path in pending:
            apply(conn, path)
    if not pending:
        print("up to date")


if __name__ == "__main__":
    main()
