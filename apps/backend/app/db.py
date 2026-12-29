import psycopg
from psycopg import RawCursor
from psycopg.rows import dict_row
from psycopg.types.string import TextLoader
from psycopg_pool import ConnectionPool

from app.config import settings

# Ids come back as text, as in the old API.
psycopg.adapters.register_loader("uuid", TextLoader)

pool = ConnectionPool(
    settings.database_url,
    # RawCursor keeps PostgreSQL's own $1 style, so the SQL can be copied from the old repositories.
    kwargs={"cursor_factory": RawCursor, "row_factory": dict_row, "options": "-c timezone=UTC"},
    min_size=1,
    max_size=10,
    open=False,  # main.py opens it when the app starts
)


def query(sql: str, params: list | None = None, conn=None) -> list[dict]:
    """Runs one SQL query and returns the rows."""
    if conn is None:
        with transaction() as new_conn:
            return query(sql, params, new_conn)
    cursor = conn.execute(sql, params or [])
    return cursor.fetchall() if cursor.description else []


def transaction():
    """Runs several queries as one unit: with transaction() as conn. An error undoes all of them."""
    return pool.connection()
