"""LangGraph node functions for the QueryMind agent pipeline."""
from __future__ import annotations

import json
import os
from typing import Any

from .safety import UnsafeSQLError, validate_sql_ast


def schema_node(state: dict[str, Any]) -> dict[str, Any]:
    """Introspect schema from the active connector or fall back to Django DB."""
    connector = state.get("connector")
    if connector is not None:
        schema_info = connector.get_schema()
        return {"schema_text": schema_info.as_text(), "dialect": schema_info.dialect}

    from core.nl2sql import serialize_schema
    return {"schema_text": serialize_schema(), "dialect": "postgresql"}


def sql_generate_node(state: dict[str, Any]) -> dict[str, Any]:
    """Call Claude to generate SQL from natural language, with conversation context."""
    from core.nl2sql import NL2SQLAgent, find_similar_queries

    nl = state["natural_language"]
    schema_text = state.get("schema_text", "")
    dialect = state.get("dialect", "postgresql")
    history: list[dict[str, str]] = state.get("conversation_history", [])
    retry_error: str | None = state.get("retry_error")
    examples = find_similar_queries(nl)

    agent = NL2SQLAgent()
    if agent.client is None:
        from core.services import generate_demo_query
        demo = generate_demo_query(nl)
        return {
            "generated_sql": demo.sql,
            "explanation": demo.explanation,
            "tables_used": demo.tables_used,
            "complexity_level": "pattern",
            "confidence": 0.75,
        }

    example_block = "\n\n".join(
        f"User: {e.user_input}\nSQL: {e.generated_sql}" for e in examples
    )
    system = (
        f"You are QueryMind, a {dialect} NL2SQL engine.\n"
        "Generate read-only SELECT queries only.\n"
        "Return strict JSON: {\"sql\": \"...\", \"explanation\": \"...\", \"tables_used\": [...], \"complexity_level\": \"...\"}\n\n"
        f"Schema:\n{schema_text}"
    )
    if example_block:
        system += f"\n\nExamples:\n{example_block}"

    # Build message list: prior conversation turns + current question
    messages: list[dict[str, str]] = []
    for turn in history[-6:]:  # Keep last 3 Q&A pairs (6 messages)
        messages.append({"role": turn["role"], "content": turn["content"]})

    user_content = nl
    if retry_error:
        user_content = (
            f"{nl}\n\nThe previous SQL failed with this error:\n{retry_error}\n"
            "Please fix the SQL and try again."
        )

    messages.append({"role": "user", "content": user_content})

    response = agent.client.messages.create(
        model=agent.model,
        max_tokens=1000,
        system=system,
        messages=messages,
    )
    content = "".join(block.text for block in response.content if getattr(block, "text", None))
    try:
        payload = json.loads(content)
    except json.JSONDecodeError:
        # Claude returned prose — extract SQL block if present
        import re
        sql_match = re.search(r"```sql\n(.+?)```", content, re.DOTALL)
        payload = {"sql": sql_match.group(1).strip() if sql_match else "", "explanation": content}

    return {
        "generated_sql": payload.get("sql", ""),
        "explanation": payload.get("explanation", ""),
        "tables_used": payload.get("tables_used", []),
        "complexity_level": payload.get("complexity_level", "llm"),
        "confidence": 0.94,
    }


def validate_node(state: dict[str, Any]) -> dict[str, Any]:
    """AST-validate the generated SQL."""
    sql = state.get("generated_sql", "")
    dialect = state.get("dialect", "postgresql")
    try:
        validate_sql_ast(sql, dialect=dialect)
        return {"validation_error": None}
    except UnsafeSQLError as exc:
        return {"validation_error": str(exc)}


def execute_node(state: dict[str, Any]) -> dict[str, Any]:
    """Execute the validated SQL; on error populate execution_error for retry."""
    if state.get("validation_error"):
        return {"results": [], "row_count": 0, "execution_error": state["validation_error"]}

    sql = state.get("generated_sql", "")
    connector = state.get("connector")

    try:
        if connector is not None:
            rows = connector.execute_query(sql)
        else:
            from core.nl2sql import NL2SQLAgent
            rows, _ = NL2SQLAgent().execute(sql)
        return {"results": rows, "row_count": len(rows), "execution_error": None}
    except Exception as exc:
        return {"results": [], "row_count": 0, "execution_error": str(exc)}
