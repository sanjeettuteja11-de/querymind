"""Abstract base connector interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


class ConnectorError(Exception):
    pass


@dataclass
class ColumnInfo:
    name: str
    data_type: str
    nullable: bool = True


@dataclass
class TableInfo:
    name: str
    row_count: int = 0
    columns: list[ColumnInfo] = field(default_factory=list)


@dataclass
class SchemaInfo:
    source_id: str
    source_name: str
    tables: list[TableInfo] = field(default_factory=list)
    dialect: str = "sql"

    def as_text(self) -> str:
        lines: list[str] = []
        for t in self.tables:
            lines.append(f"TABLE {t.name} ({t.row_count} rows)")
            for c in t.columns:
                null_str = " nullable" if c.nullable else ""
                lines.append(f"  - {c.name}: {c.data_type}{null_str}")
        return "\n".join(lines)


class BaseConnector(ABC):
    source_type: str = "base"

    @abstractmethod
    def test_connection(self) -> bool:
        """Return True if the connection succeeds."""

    @abstractmethod
    def get_schema(self) -> SchemaInfo:
        """Introspect and return schema metadata."""

    @abstractmethod
    def execute_query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]:
        """Execute a read-only SQL query and return rows as dicts."""

    @abstractmethod
    def close(self) -> None:
        """Release resources."""
