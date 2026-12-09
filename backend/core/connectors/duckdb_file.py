"""DuckDB connector for file-based sources (CSV, Excel, Parquet, JSON)."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import duckdb

from .base import BaseConnector, ColumnInfo, ConnectorError, SchemaInfo, TableInfo

SUPPORTED_EXTENSIONS = {".csv", ".tsv", ".xlsx", ".xls", ".parquet", ".json", ".jsonl"}


class DuckDBFileConnector(BaseConnector):
    source_type = "file"

    def __init__(self, file_path: str) -> None:
        self._path = Path(file_path)
        if not self._path.exists():
            raise ConnectorError(f"File not found: {file_path}")
        if self._path.suffix.lower() not in SUPPORTED_EXTENSIONS:
            raise ConnectorError(f"Unsupported file type: {self._path.suffix}")
        self._table_name = self._path.stem.replace("-", "_").replace(" ", "_")
        self._conn: duckdb.DuckDBPyConnection | None = None
        self._setup()

    def _setup(self) -> None:
        self._conn = duckdb.connect(":memory:")
        ext = self._path.suffix.lower()
        path_str = str(self._path)
        if ext in {".csv", ".tsv"}:
            self._conn.execute(
                f"CREATE TABLE {self._table_name} AS SELECT * FROM read_csv_auto('{path_str}')"
            )
        elif ext in {".xlsx", ".xls"}:
            self._conn.execute("INSTALL spatial; LOAD spatial;")
            self._conn.execute(
                f"CREATE TABLE {self._table_name} AS SELECT * FROM st_read('{path_str}')"
            )
        elif ext == ".parquet":
            self._conn.execute(
                f"CREATE TABLE {self._table_name} AS SELECT * FROM read_parquet('{path_str}')"
            )
        elif ext in {".json", ".jsonl"}:
            self._conn.execute(
                f"CREATE TABLE {self._table_name} AS SELECT * FROM read_json_auto('{path_str}')"
            )

    def test_connection(self) -> bool:
        try:
            self._conn.execute(f"SELECT 1 FROM {self._table_name} LIMIT 1")
            return True
        except Exception:
            return False

    def get_schema(self) -> SchemaInfo:
        try:
            result = self._conn.execute(f"DESCRIBE {self._table_name}").fetchall()
            row_count = self._conn.execute(f"SELECT COUNT(*) FROM {self._table_name}").fetchone()[0]
            columns = [
                ColumnInfo(name=row[0], data_type=row[1], nullable=row[2] == "YES")
                for row in result
            ]
            return SchemaInfo(
                source_id="",
                source_name=self._table_name,
                tables=[TableInfo(name=self._table_name, row_count=int(row_count), columns=columns)],
                dialect="duckdb",
            )
        except Exception as exc:
            raise ConnectorError(f"Schema introspection failed: {exc}") from exc

    def execute_query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]:
        try:
            result = self._conn.execute(sql, params or [])
            keys = [desc[0] for desc in result.description]
            return [dict(zip(keys, row)) for row in result.fetchall()]
        except Exception as exc:
            raise ConnectorError(f"Query execution failed: {exc}") from exc

    def close(self) -> None:
        if self._conn:
            self._conn.close()
            self._conn = None
