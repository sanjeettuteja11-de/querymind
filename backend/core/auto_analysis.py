"""Auto-analysis: full data profile + AI insights on connect/upload."""
from __future__ import annotations

import json
import os
from typing import Any


def _numeric_types() -> tuple[str, ...]:
    return ("int", "float", "double", "decimal", "numeric", "real", "bigint", "smallint", "tinyint", "number")


def _string_types() -> tuple[str, ...]:
    return ("char", "text", "varchar", "string", "clob")


def _profile_table(connector: Any, tbl: str, columns: list[Any]) -> dict[str, Any]:
    """Build a per-table profile: row count, column stats, missing values."""
    profile: dict[str, Any] = {"table": tbl, "columns": []}

    # Row / column count
    try:
        rows = connector.execute_query(f'SELECT COUNT(*) AS cnt FROM "{tbl}"')
        profile["row_count"] = rows[0]["cnt"] if rows else 0
    except Exception:
        profile["row_count"] = 0

    for col in columns:
        col_name = col.name
        dtype = col.data_type.lower()
        col_profile: dict[str, Any] = {"name": col_name, "type": col.data_type, "nullable": col.nullable}

        # Null percentage
        try:
            r = connector.execute_query(
                f'SELECT COUNT(*) AS total, COUNT("{col_name}") AS non_null FROM "{tbl}"'
            )
            if r and r[0]["total"]:
                total = r[0]["total"]
                non_null = r[0]["non_null"]
                col_profile["null_pct"] = round((1 - non_null / total) * 100, 1)
                col_profile["non_null_count"] = non_null
            else:
                col_profile["null_pct"] = 0.0
        except Exception:
            col_profile["null_pct"] = None

        # Distinct count
        try:
            r = connector.execute_query(f'SELECT COUNT(DISTINCT "{col_name}") AS d FROM "{tbl}"')
            col_profile["distinct_count"] = r[0]["d"] if r else None
        except Exception:
            col_profile["distinct_count"] = None

        # Numeric stats
        if any(t in dtype for t in _numeric_types()):
            try:
                r = connector.execute_query(
                    f'SELECT MIN("{col_name}") AS mn, MAX("{col_name}") AS mx, '
                    f'AVG(CAST("{col_name}" AS FLOAT)) AS avg FROM "{tbl}"'
                )
                if r:
                    col_profile["min"] = r[0]["mn"]
                    col_profile["max"] = r[0]["mx"]
                    col_profile["avg"] = round(float(r[0]["avg"]), 4) if r[0]["avg"] is not None else None
            except Exception:
                pass

            # Histogram (10 buckets via top-10 value distribution)
            try:
                r = connector.execute_query(
                    f'SELECT "{col_name}" AS v, COUNT(*) AS cnt FROM "{tbl}" '
                    f'WHERE "{col_name}" IS NOT NULL GROUP BY "{col_name}" ORDER BY "{col_name}" LIMIT 20'
                )
                col_profile["histogram"] = [{"value": row["v"], "count": row["cnt"]} for row in r]
            except Exception:
                pass

        # String top values
        if any(t in dtype for t in _string_types()):
            try:
                r = connector.execute_query(
                    f'SELECT "{col_name}" AS v, COUNT(*) AS cnt FROM "{tbl}" '
                    f'WHERE "{col_name}" IS NOT NULL GROUP BY "{col_name}" ORDER BY cnt DESC LIMIT 10'
                )
                col_profile["top_values"] = [{"value": row["v"], "count": row["cnt"]} for row in r]
            except Exception:
                pass

        profile["columns"].append(col_profile)

    return profile


def _detect_relationships(schema: Any) -> list[dict[str, Any]]:
    """Heuristic PK/FK detection by column name patterns."""
    relationships: list[dict[str, Any]] = []
    table_names = {t.name for t in schema.tables}

    for table in schema.tables:
        col_names = {c.name for c in table.columns}
        for col in table.columns:
            name = col.name.lower()
            # Likely PK
            if name in ("id", f"{table.name.lower()}_id", f"{table.name.lower()}id"):
                pass  # Mark as PK in column profile later
            # Likely FK: ends with _id and matches another table name
            if name.endswith("_id") or name.endswith("id"):
                ref_candidate = name.removesuffix("_id").removesuffix("id")
                for t in table_names:
                    if t.lower() == ref_candidate and t != table.name:
                        relationships.append({
                            "from_table": table.name,
                            "from_column": col.name,
                            "to_table": t,
                            "to_column": "id",
                            "confidence": "likely",
                        })
                        break

    return relationships


def _ai_insights(schema_text: str, profiles: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Ask Claude for 5 short insights based on the schema + profile summary."""
    import anthropic

    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        return []

    # Build a compact summary (not the full data)
    summary_lines: list[str] = [schema_text, "\nTable profiles:"]
    for p in profiles[:5]:
        summary_lines.append(f"- {p['table']}: {p.get('row_count', '?')} rows, {len(p['columns'])} columns")
        for c in p["columns"][:5]:
            null_str = f", {c.get('null_pct', '?')}% null" if c.get("null_pct") is not None else ""
            dist_str = f", {c.get('distinct_count', '?')} distinct" if c.get("distinct_count") is not None else ""
            summary_lines.append(f"  · {c['name']} ({c['type']}{null_str}{dist_str})")

    prompt = "\n".join(summary_lines)

    client = anthropic.Anthropic(api_key=api_key)
    try:
        response = client.messages.create(
            model="claude-haiku-4-5",
            max_tokens=800,
            system=(
                "You are a data analyst. Given a dataset profile, return exactly 5 short insights "
                "as a JSON array. Each insight: {title, description (1 sentence), type (trend|anomaly|distribution|relationship|quality), "
                "suggested_question (a natural-language question the user could ask)}. "
                "Return ONLY valid JSON, no prose."
            ),
            messages=[{"role": "user", "content": prompt}],
        )
        content = response.content[0].text
        # Strip markdown code fences if present
        content = content.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        return json.loads(content)
    except Exception:
        return []


def _suggested_questions(schema_text: str) -> list[str]:
    """Ask Claude for 5-8 clickable starter questions."""
    import anthropic

    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        return [
            "Show me the first 10 rows",
            "How many rows are in each table?",
            "What are the most common values?",
        ]

    client = anthropic.Anthropic(api_key=api_key)
    try:
        response = client.messages.create(
            model="claude-haiku-4-5",
            max_tokens=400,
            system=(
                "You are a data analyst. Given a database schema, return 6 short natural-language questions "
                "a user might want to ask. Return a JSON array of strings only."
            ),
            messages=[{"role": "user", "content": schema_text}],
        )
        content = response.content[0].text.strip()
        content = content.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        return json.loads(content)
    except Exception:
        return [
            "Show me the first 10 rows",
            "How many rows are in each table?",
            "What are the most common values?",
            "Are there any missing values?",
            "Show a summary of numeric columns",
        ]


def run_auto_analysis(connector: Any) -> dict[str, Any]:
    """Full profile: row counts, column stats, relationships, AI insights, suggested questions."""
    schema = connector.get_schema()
    if not schema.tables:
        return {"error": "No tables found", "profiles": [], "insights": [], "relationships": [], "suggested_questions": []}

    # Per-table profiles
    profiles: list[dict[str, Any]] = []
    for table in schema.tables:
        profiles.append(_profile_table(connector, table.name, table.columns))

    # Heuristic relationship detection
    relationships = _detect_relationships(schema)

    # AI insights (uses only the compact schema + profile summary, never raw data)
    insights = _ai_insights(schema.as_text(), profiles)

    # Suggested starter questions
    questions = _suggested_questions(schema.as_text())

    return {
        "table_count": len(schema.tables),
        "schema_text": schema.as_text(),
        "profiles": profiles,
        "relationships": relationships,
        "insights": insights,
        "suggested_questions": questions,
    }
