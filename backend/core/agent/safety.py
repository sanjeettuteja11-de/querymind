"""AST-based SQL safety validation using sqlglot."""
from __future__ import annotations

import sqlglot
from sqlglot import exp

FORBIDDEN_STATEMENT_TYPES = (
    exp.Drop,
    exp.Create,
    exp.Alter,
    exp.Insert,
    exp.Update,
    exp.Delete,
    exp.TruncateTable,
    exp.Grant,
)


class UnsafeSQLError(ValueError):
    pass


def validate_sql_ast(sql: str, dialect: str = "postgres") -> str:
    """Parse SQL with sqlglot and reject any non-SELECT statement."""
    try:
        statements = sqlglot.parse(sql, dialect=dialect)
    except sqlglot.errors.ParseError as exc:
        raise UnsafeSQLError(f"SQL parse error: {exc}") from exc

    if not statements:
        raise UnsafeSQLError("No SQL statement found.")

    for stmt in statements:
        if stmt is None:
            continue
        if isinstance(stmt, FORBIDDEN_STATEMENT_TYPES):
            raise UnsafeSQLError(f"Forbidden statement type: {type(stmt).__name__}")
        if not isinstance(stmt, (exp.Select, exp.With)):
            raise UnsafeSQLError(f"Only SELECT/CTE queries are allowed, got: {type(stmt).__name__}")

    return sql
