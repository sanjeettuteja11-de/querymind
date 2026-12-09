"""PostgreSQL connector using SQLAlchemy."""
from __future__ import annotations

from typing import Any

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import SQLAlchemyError

from .base import BaseConnector, ColumnInfo, ConnectorError, SchemaInfo, TableInfo


class PostgresConnector(BaseConnector):
    source_type = "postgres"

    def __init__(self, host: str, port: int, database: str, username: str, password: str) -> None:
        url = f"postgresql+psycopg://{username}:{password}@{host}:{port}/{database}"
        try:
            self._engine = create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 10})
        except Exception as exc:
            raise ConnectorError(f"Failed to create engine: {exc}") from exc

    def test_connection(self) -> bool:
        try:
            with self._engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return True
        except SQLAlchemyError:
            return False

    def get_schema(self) -> SchemaInfo:
        try:
            inspector = inspect(self._engine)
            tables: list[TableInfo] = []
            for table_name in inspector.get_table_names(schema="public"):
                columns = [
                    ColumnInfo(
                        name=col["name"],
                        data_type=str(col["type"]),
                        nullable=bool(col.get("nullable", True)),
                    )
                    for col in inspector.get_columns(table_name, schema="public")
                ]
                with self._engine.connect() as conn:
                    row_count = conn.execute(
                        text(f'SELECT COUNT(*) FROM "{table_name}"')
                    ).scalar() or 0
                tables.append(TableInfo(name=table_name, row_count=int(row_count), columns=columns))
            return SchemaInfo(source_id="", source_name="", tables=tables, dialect="postgresql")
        except SQLAlchemyError as exc:
            raise ConnectorError(f"Schema introspection failed: {exc}") from exc

    def execute_query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]:
        try:
            with self._engine.connect() as conn:
                conn.execute(text("SET TRANSACTION READ ONLY"))
                result = conn.execute(text(sql), params or {})
                keys = list(result.keys())
                return [dict(zip(keys, row)) for row in result.fetchall()]
        except SQLAlchemyError as exc:
            raise ConnectorError(f"Query execution failed: {exc}") from exc

    def close(self) -> None:
        self._engine.dispose()
