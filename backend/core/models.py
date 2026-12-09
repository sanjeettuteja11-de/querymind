"""Core data models for QueryMind."""
from __future__ import annotations

import uuid

from django.db import models


class DataSource(models.Model):
    SOURCE_TYPES = [
        ("postgres", "PostgreSQL"),
        ("mysql", "MySQL"),
        ("sqlite", "SQLite"),
        ("file", "File Upload"),
    ]
    """Registered external data source (database or uploaded file)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=120)
    source_type = models.CharField(max_length=20, choices=SOURCE_TYPES)
    credentials_token = models.TextField(blank=True)
    file_path = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_connected_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        db_table = "data_source"

    def __str__(self) -> str:
        return f"{self.name} ({self.source_type})"


class Conversation(models.Model):
    """Multi-turn conversation tied to a data source."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    source = models.ForeignKey(DataSource, on_delete=models.CASCADE, related_name="conversations", null=True, blank=True)
    title = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        db_table = "conversation"

    def __str__(self) -> str:
        return self.title or str(self.id)


class Message(models.Model):
    """Single turn in a conversation — user question or assistant response."""

    ROLE_CHOICES = [("user", "User"), ("assistant", "Assistant")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=12, choices=ROLE_CHOICES)
    content = models.TextField()
    sql = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]
        db_table = "message"

    def __str__(self) -> str:
        return f"{self.role}: {self.content[:60]}"


class QueryLog(models.Model):
    """Stores a generated SQL attempt and its execution metadata."""

    user_input = models.TextField()
    generated_sql = models.TextField()
    explanation = models.TextField(blank=True)
    execution_status = models.CharField(max_length=32)
    execution_time_ms = models.PositiveIntegerField(default=0)
    result_row_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        db_table = "query_log"

    def __str__(self) -> str:
        """Return a compact admin display string."""
        return f"{self.execution_status}: {self.user_input[:40]}"


class EtlLog(models.Model):
    """Tracks ETL pipeline runs for the analytics schema."""

    run_started_at = models.DateTimeField(auto_now_add=True)
    run_finished_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20)
    records_loaded = models.PositiveIntegerField(default=0)
    last_processed_enrollment_id = models.BigIntegerField(null=True, blank=True)
    message = models.TextField(blank=True)

    class Meta:
        ordering = ["-run_started_at"]
        db_table = "etl_log"

    def __str__(self) -> str:
        """Return a compact admin display string."""
        return f"{self.status} ({self.records_loaded})"
