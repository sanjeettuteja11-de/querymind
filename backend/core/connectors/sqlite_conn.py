"""SQLite connector (file-based via SQLAlchemy)."""
from __future__ import annotations

from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, inspect, text

from .base import BaseConnector, ColumnInfo, ConnectorError, SchemaInfo, TableInfo


class SQLiteConnector(BaseConnector):
    source_type = "sqlite"

    def __init__(self, file_path: str) -> None:
        path = Path(file_path)
        if not path.exists():
            raise ConnectorError(f"SQLite file not found: {file_path}")
        self._engine = create_engine(f"sqlite:///{file_path}", connect_args={"check_same_thread": False})

    def test_connection(self) -> bool:
        try:
            with self._engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True
        except Exception:
            return False

    def get_schema(self) -> SchemaInfo:
        insp = inspect(self._engine)
        tables: list[TableInfo] = []
        for table_name in insp.get_table_names():
            cols = [
                ColumnInfo(
                    name=c["name"],
                    data_type=str(c["type"]),
                    nullable=c.get("nullable", True),
                )
                for c in insp.get_columns(table_name)
            ]
            with self._engine.connect() as conn:
                row = conn.execute(text(f'SELECT COUNT(*) FROM "{table_name}"')).fetchone()
                row_count = row[0] if row else 0
            tables.append(TableInfo(name=table_name, row_count=row_count, columns=cols))
        return SchemaInfo(source_id="", source_name="", tables=tables, dialect="sqlite")

    def execute_query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]:
        with self._engine.connect() as conn:
            result = conn.execute(text(sql), params or {})
            keys = list(result.keys())
            return [dict(zip(keys, row)) for row in result.fetchall()]

    def close(self) -> None:
        self._engine.dispose()
