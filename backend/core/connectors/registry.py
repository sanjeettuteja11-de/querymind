"""Connector registry — builds live connectors from DataSource model records."""
from __future__ import annotations

import base64
import json
import os
from typing import Any

from cryptography.fernet import Fernet

from .base import BaseConnector, ConnectorError
from .postgres import PostgresConnector
from .duckdb_file import DuckDBFileConnector
from .mysql import MySQLConnector
from .sqlite_conn import SQLiteConnector

_FERNET_KEY_ENV = "QUERYMIND_FERNET_KEY"


def _get_fernet() -> Fernet:
    key = os.getenv(_FERNET_KEY_ENV)
    if not key:
        key = base64.urlsafe_b64encode(b"querymind-dev-key-32bytes-padded!").decode()
        os.environ[_FERNET_KEY_ENV] = key
    return Fernet(key.encode() if isinstance(key, str) else key)


def encrypt_credentials(creds: dict[str, Any]) -> str:
    return _get_fernet().encrypt(json.dumps(creds).encode()).decode()


def decrypt_credentials(token: str) -> dict[str, Any]:
    return json.loads(_get_fernet().decrypt(token.encode()).decode())


class ConnectorRegistry:
    """Build a live connector from a DataSource record's encrypted credentials."""

    @staticmethod
    def build(source_type: str, credentials_token: str, file_path: str | None = None) -> BaseConnector:
        if source_type == "file":
            if not file_path:
                raise ConnectorError("file_path is required for file connectors")
            return DuckDBFileConnector(file_path)

        creds = decrypt_credentials(credentials_token)
        if source_type == "postgres":
            return PostgresConnector(
                host=creds["host"],
                port=int(creds.get("port", 5432)),
                database=creds["database"],
                username=creds["username"],
                password=creds["password"],
            )

        if source_type == "mysql":
            return MySQLConnector(
                host=creds["host"],
                port=int(creds.get("port", 3306)),
                database=creds["database"],
                username=creds["username"],
                password=creds["password"],
            )

        if source_type == "sqlite":
            if not file_path:
                raise ConnectorError("file_path is required for SQLite connectors")
            return SQLiteConnector(file_path)

        raise ConnectorError(f"Unknown source type: {source_type}")
