"""
Repeatable, non-destructive MySQL -> Supabase PostgreSQL data migration script.

Reads all Django-managed tables from the source MySQL database (READ-ONLY),
transforms incompatible types (booleans, JSON, naive datetimes), inserts into
Supabase PostgreSQL in topological foreign-key order preserving primary keys
and timestamps, synchronizes PostgreSQL ID sequences, and verifies row counts.

Usage:
    # Set MYSQL_* and DATABASE_URL (or SUPABASE_DB_*) in backend/.env or env vars
    # Install pymysql temporarily for the migration run: pip install pymysql
    python scripts/migrate_mysql_to_postgres.py --dry-run
    python scripts/migrate_mysql_to_postgres.py
"""

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import django
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
load_dotenv(BASE_DIR / ".env")
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.apps import apps  # noqa: E402
from django.db import models  # noqa: E402


def get_mysql_connection():
    try:
        import pymysql
    except ImportError as exc:
        raise RuntimeError(
            "PyMySQL is required only when running the MySQL -> PostgreSQL data "
            "migration script. Install it temporarily with: pip install pymysql"
        ) from exc

    return pymysql.connect(
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", ""),
        database=os.getenv("MYSQL_DATABASE", "keystone_real_estate"),
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
        read_timeout=60,
    )


def get_postgres_connection():
    import psycopg

    database_url = os.getenv("DATABASE_URL", "").strip()
    if database_url:
        return psycopg.connect(database_url)

    host = os.getenv("SUPABASE_DB_HOST", os.getenv("POSTGRES_HOST", "127.0.0.1"))
    port = os.getenv("SUPABASE_DB_PORT", os.getenv("POSTGRES_PORT", "5432"))
    dbname = os.getenv("SUPABASE_DB_NAME", os.getenv("POSTGRES_DB", "postgres"))
    user = os.getenv("SUPABASE_DB_USER", os.getenv("POSTGRES_USER", "postgres"))
    password = os.getenv("SUPABASE_DB_PASSWORD", os.getenv("POSTGRES_PASSWORD", ""))
    sslmode = os.getenv(
        "SUPABASE_DB_SSLMODE",
        "disable" if host in ("localhost", "127.0.0.1") else "require",
    )
    return psycopg.connect(
        host=host,
        port=port,
        dbname=dbname,
        user=user,
        password=password,
        sslmode=sslmode,
    )


def topological_sort_models() -> list[type[models.Model]]:
    """Order concrete Django models so referenced FK targets come before dependents."""
    all_models = [
        m
        for m in apps.get_models(include_auto_created=True)
        if m._meta.managed and not m._meta.proxy
    ]
    model_set = set(all_models)
    deps: dict[type[models.Model], set[type[models.Model]]] = {}

    for m in all_models:
        m_deps = set()
        for field in m._meta.get_fields():
            if isinstance(field, (models.ForeignKey, models.OneToOneField)) and field.concrete:
                target = field.related_model
                if target in model_set and target is not m:
                    m_deps.add(target)
        deps[m] = m_deps

    ordered: list[type[models.Model]] = []
    visited: set[type[models.Model]] = set()
    visiting: set[type[models.Model]] = set()

    def visit(model: type[models.Model]):
        if model in visited:
            return
        if model in visiting:
            # Break cycles gracefully
            return
        visiting.add(model)
        for dep in deps.get(model, ()):
            visit(dep)
        visiting.remove(model)
        visited.add(model)
        ordered.append(model)

    for m in all_models:
        visit(m)

    return ordered


def convert_value(value: Any, field: models.Field) -> Any:
    if value is None:
        return None

    if isinstance(field, models.BooleanField):
        if isinstance(value, (int, bool)):
            return bool(value)
        if isinstance(value, str):
            return value.lower() in ("1", "true", "yes")
        return bool(value)

    if isinstance(field, models.JSONField):
        from psycopg.types.json import Jsonb

        if isinstance(value, str):
            try:
                return Jsonb(json.loads(value))
            except json.JSONDecodeError:
                return Jsonb(value)
        return Jsonb(value)

    if isinstance(field, models.DateTimeField) and isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value

    return value


def sync_sequence(pg_conn, table_name: str, pk_col: str) -> None:
    with pg_conn.cursor() as cur:
        cur.execute(
            "SELECT pg_get_serial_sequence(%s, %s)",
            (table_name, pk_col),
        )
        row = cur.fetchone()
        seq_name = row[0] if row else None
        if seq_name:
            cur.execute(
                f'SELECT setval(%s, COALESCE((SELECT MAX("{pk_col}") FROM "{table_name}"), 1), '
                f'(SELECT MAX("{pk_col}") IS NOT NULL FROM "{table_name}"))',
                (seq_name,),
            )


def migrate(dry_run: bool = False, batch_size: int = 500) -> int:
    ordered_models = topological_sort_models()
    mysql_conn = get_mysql_connection()
    pg_conn = None if dry_run else get_postgres_connection()

    mismatches = []
    try:
        for model in ordered_models:
            table_name = model._meta.db_table
            concrete_fields = [f for f in model._meta.local_fields if f.concrete]
            columns = [f.column for f in concrete_fields]
            field_by_col = {f.column: f for f in concrete_fields}
            pk_col = model._meta.pk.column

            with mysql_conn.cursor() as my_cur:
                my_cur.execute(f"SELECT COUNT(*) AS cnt FROM `{table_name}`")
                mysql_count = int(my_cur.fetchone()["cnt"])

            if dry_run:
                print(f"[DRY-RUN] {table_name}: {mysql_count} MySQL rows ready")
                continue

            if mysql_count == 0:
                sync_sequence(pg_conn, table_name, pk_col)
                pg_conn.commit()
                print(f"[SKIP] {table_name}: 0 rows")
                continue

            col_list_pg = ", ".join(f'"{c}"' for c in columns)
            placeholders = ", ".join(["%s"] * len(columns))
            insert_sql = (
                f'INSERT INTO "{table_name}" ({col_list_pg}) '
                f"VALUES ({placeholders}) "
                f'ON CONFLICT ("{pk_col}") DO NOTHING'
            )

            col_list_my = ", ".join(f"`{c}`" for c in columns)
            offset = 0
            inserted_total = 0

            with pg_conn.cursor() as pg_cur:
                while offset < mysql_count:
                    with mysql_conn.cursor() as my_cur:
                        my_cur.execute(
                            f"SELECT {col_list_my} FROM `{table_name}` "
                            f"ORDER BY `{pk_col}` ASC LIMIT %s OFFSET %s",
                            (batch_size, offset),
                        )
                        rows = my_cur.fetchall()

                    if not rows:
                        break

                    batch_params = [
                        tuple(
                            convert_value(row[col], field_by_col[col])
                            for col in columns
                        )
                        for row in rows
                    ]
                    pg_cur.executemany(insert_sql, batch_params)
                    inserted_total += len(batch_params)
                    offset += batch_size

                sync_sequence(pg_conn, table_name, pk_col)
            pg_conn.commit()

            with pg_conn.cursor() as pg_cur:
                pg_cur.execute(f'SELECT COUNT(*) FROM "{table_name}"')
                pg_count = int(pg_cur.fetchone()[0])

            status_label = "OK" if pg_count >= mysql_count else "MISMATCH"
            if pg_count < mysql_count:
                mismatches.append((table_name, mysql_count, pg_count))
            print(
                f"[{status_label}] {table_name}: MySQL={mysql_count}, PostgreSQL={pg_count}"
            )

        if mismatches:
            print("\nRow count mismatches detected:")
            for tbl, my_c, pg_c in mismatches:
                print(f"  - {tbl}: MySQL={my_c}, PostgreSQL={pg_c}")
            return 1

        print("\nData migration and verification completed successfully.")
        return 0
    finally:
        mysql_conn.close()
        if pg_conn is not None:
            pg_conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Migrate Keystone data from MySQL to Supabase PostgreSQL."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Inspect MySQL row counts without writing to PostgreSQL.",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=500,
        help="Number of rows to transfer per batch (default: 500).",
    )
    args = parser.parse_args()
    sys.exit(migrate(dry_run=args.dry_run, batch_size=args.batch_size))
