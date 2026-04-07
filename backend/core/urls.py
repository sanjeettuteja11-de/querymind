"""URL routes for QueryMind core APIs."""
from django.urls import path

from . import views

urlpatterns = [
    path("", views.api_root, name="api-root"),
    path("health", views.health, name="health"),
    path("schema", views.schema, name="schema"),
    path("query", views.query, name="query"),
    path("query/stream", views.query_stream, name="query-stream"),
    path("history", views.history, name="history"),
    path("analytics/rollup", views.analytics_rollup, name="analytics-rollup"),
    path("admin/etl/run", views.run_etl, name="admin-etl-run"),
]
