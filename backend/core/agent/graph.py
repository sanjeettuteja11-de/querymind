"""LangGraph StateGraph for the QueryMind agent pipeline with retry."""
from __future__ import annotations

from time import perf_counter
from typing import Any

from langgraph.graph import StateGraph, END

from .nodes import execute_node, schema_node, sql_generate_node, validate_node

MAX_RETRIES = 2


def _after_validate(state: dict[str, Any]) -> str:
    return "execute" if not state.get("validation_error") else END


def _after_execute(state: dict[str, Any]) -> str:
    """Retry on execution error up to MAX_RETRIES times."""
    if not state.get("execution_error"):
        return END
    retries = state.get("retry_count", 0)
    if retries < MAX_RETRIES:
        return "generate"  # loop back with error context
    return END


def _increment_retry(state: dict[str, Any]) -> dict[str, Any]:
    """Inject the execution error as retry context before regenerating SQL."""
    return {
        "retry_count": state.get("retry_count", 0) + 1,
        "retry_error": state.get("execution_error", ""),
    }


def build_graph() -> Any:
    graph = StateGraph(dict)
    graph.add_node("schema", schema_node)
    graph.add_node("generate", sql_generate_node)
    graph.add_node("validate", validate_node)
    graph.add_node("execute", execute_node)
    graph.add_node("prepare_retry", _increment_retry)

    graph.set_entry_point("schema")
    graph.add_edge("schema", "generate")
    graph.add_edge("generate", "validate")
    graph.add_conditional_edges("validate", _after_validate, {"execute": "execute", END: END})
    graph.add_conditional_edges("execute", _after_execute, {"generate": "prepare_retry", END: END})
    graph.add_edge("prepare_retry", "generate")

    return graph.compile()


_COMPILED = None


def run_agent_query(
    natural_language: str,
    connector: Any | None = None,
    conversation_history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Run the full agent pipeline and return a unified result dict."""
    global _COMPILED
    if _COMPILED is None:
        _COMPILED = build_graph()

    start = perf_counter()
    initial_state: dict[str, Any] = {
        "natural_language": natural_language,
        "connector": connector,
        "conversation_history": conversation_history or [],
        "retry_count": 0,
        "retry_error": None,
    }
    final_state = _COMPILED.invoke(initial_state)
    elapsed_ms = int((perf_counter() - start) * 1000)

    return {
        "sql": final_state.get("generated_sql", ""),
        "results": final_state.get("results", []),
        "explanation": final_state.get("explanation", ""),
        "execution_time": elapsed_ms,
        "tables_used": final_state.get("tables_used", []),
        "complexity_level": final_state.get("complexity_level", "pattern"),
        "confidence": final_state.get("confidence", 0.0),
        "validation_error": final_state.get("validation_error"),
        "execution_error": final_state.get("execution_error"),
        "row_count": final_state.get("row_count", 0),
        "retries": final_state.get("retry_count", 0),
    }
