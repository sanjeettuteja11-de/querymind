"""API views for QueryMind."""
from __future__ import annotations

import json
import time

from django.http import StreamingHttpResponse
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from .analytics import fetch_rollup_payload
from .etl import run_incremental_etl
from .models import QueryLog
from .serializers import QueryLogSerializer, QueryRequestSerializer
from .services import get_schema_payload, run_querymind_query
from .throttles import QueryRateThrottle


@api_view(["GET"])
def api_root(_request) -> Response:
    """Return a simple API index."""
    return Response(
        {
            "name": "QueryMind API",
            "endpoints": {
                "query": "/api/query",
                "schema": "/api/schema",
                "history": "/api/history",
                "analytics_rollup": "/api/analytics/rollup",
                "admin_etl_run": "/api/admin/etl/run",
                "query_stream": "/api/query/stream",
                "health": "/api/health",
            },
        }
    )


@api_view(["GET"])
def health(_request) -> Response:
    """Return a health payload for local smoke tests."""
    return Response({"status": "ok"})


@api_view(["GET"])
def schema(_request) -> Response:
    """Return a compact schema representation for the frontend."""
    return Response(get_schema_payload())


@api_view(["POST"])
def query(request) -> Response:
    """Accept a natural-language query and return a SQL result."""
    for throttle in [QueryRateThrottle()]:
        if not throttle.allow_request(request, query):
            return Response({"detail": "Rate limit exceeded."}, status=status.HTTP_429_TOO_MANY_REQUESTS)

    serializer = QueryRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    natural_language = serializer.validated_data["natural_language"]
    generated = run_querymind_query(natural_language)

    QueryLog.objects.create(
        user_input=natural_language,
        generated_sql=str(generated["sql"]),
        explanation=str(generated["explanation"]),
        execution_status="success",
        execution_time_ms=int(generated["execution_time"]),
        result_row_count=len(generated["results"]),
    )

    return Response(generated, status=status.HTTP_200_OK)


@api_view(["GET"])
def history(request) -> Response:
    """Return paginated query history records."""
    paginator = PageNumberPagination()
    paginator.page_size = 10
    queryset = QueryLog.objects.all()
    page = paginator.paginate_queryset(queryset, request)
    serializer = QueryLogSerializer(page, many=True)
    return paginator.get_paginated_response(serializer.data)


@api_view(["GET"])
def analytics_rollup(_request) -> Response:
    """Return chart-ready rollup data from the analytics schema."""
    return Response({"rows": fetch_rollup_payload()})


@api_view(["POST"])
def run_etl(_request) -> Response:
    """Trigger the incremental ETL pipeline."""
    try:
        result = run_incremental_etl()
        return Response(
            {
                "status": result.status,
                "records_loaded": result.records_loaded,
                "last_processed_enrollment_id": result.last_processed_enrollment_id,
                "message": result.message,
            }
        )
    except Exception as exc:
        return Response(
            {
                "status": "failed",
                "records_loaded": 0,
                "last_processed_enrollment_id": None,
                "message": str(exc),
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@api_view(["GET"])
def query_stream(request) -> StreamingHttpResponse:
    """Stream a lightweight SSE response for frontend typewriter animation."""
    natural_language = request.GET.get("natural_language", "").strip()
    if not natural_language:
        natural_language = "Show top 10 students by GPA"

    def event_stream():
        stages = [
            {"stage": "reading_schema", "token": "Reading schema: departments, students, courses, enrollments"},
            {"stage": "generating_sql", "token": "WITH ranked_students AS ("},
            {"stage": "generating_sql", "token": " SELECT roll_number, cgpa FROM student"},
            {"stage": "generating_sql", "token": " ORDER BY cgpa DESC LIMIT 10"},
            {"stage": "executing_query", "token": "Executing against PostgreSQL"},
            {"stage": "complete", "token": "Done"},
        ]
        for payload in stages:
            yield f"data: {json.dumps(payload)}\n\n"
            time.sleep(0.12)

    return StreamingHttpResponse(event_stream(), content_type="text/event-stream")
