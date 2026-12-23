"""
Transaction-scoped PostgreSQL Row Level Security (RLS) context helpers.

Because Django uses connection pooling / Supavisor in production, session-level
variables must NEVER be used to store user identity. Instead, `set_config(..., true)`
(equivalent to `SET LOCAL`) binds the context strictly to the current database
transaction and clears it automatically on commit or rollback.
"""

from contextlib import contextmanager
from django.db import connection, transaction


def set_rls_context(user) -> None:
    """
    Set transaction-local PostgreSQL session variables for RLS policies.
    Must be called inside an atomic transaction block (`transaction.atomic()`).
    No-op on non-PostgreSQL backends (e.g., SQLite test runs).
    """
    if connection.vendor != "postgresql":
        return

    user_id = str(getattr(user, "id", "") or "")
    user_category = str(getattr(user, "user_category", "") or "")
    is_authenticated = "true" if getattr(user, "is_authenticated", False) else "false"

    with connection.cursor() as cursor:
        cursor.execute("SELECT set_config('app.current_user_id', %s, true)", [user_id])
        cursor.execute("SELECT set_config('app.current_user_category', %s, true)", [user_category])
        cursor.execute("SELECT set_config('app.is_authenticated', %s, true)", [is_authenticated])


@contextmanager
def rls_atomic_context(user):
    """Execute a block inside a PostgreSQL transaction with RLS user context set."""
    with transaction.atomic():
        set_rls_context(user)
        yield
