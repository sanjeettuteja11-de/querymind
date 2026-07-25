"""Unit tests for the NL2SQL safety layer.

These tests target ``NL2SQLAgent.validate`` in isolation. Validation is the
last line of defense before a Claude-generated query touches the database,
so it needs direct coverage that does not depend on a live PostgreSQL
connection, the Anthropic API, or Django's test-database bootstrap.
"""
from __future__ import annotations

from django.test import SimpleTestCase

from core.nl2sql import NL2SQLAgent, UnsafeQueryError


class NL2SQLAgentValidateTests(SimpleTestCase):
    """Tests for the SQL safety gate used before any query execution."""

    def setUp(self) -> None:
        # NL2SQLAgent.__init__ only reads an env var and optionally builds an
        # Anthropic client; it never touches the database, so this is safe
        # to instantiate directly in a SimpleTestCase (no DB access allowed).
        self.agent = NL2SQLAgent()

    def test_simple_select_is_allowed(self) -> None:
        sql = "SELECT * FROM student;"
        self.assertEqual(self.agent.validate(sql), sql)

    def test_cte_with_clause_is_allowed(self) -> None:
        sql = "WITH ranked AS (SELECT id FROM student) SELECT * FROM ranked;"
        self.assertEqual(self.agent.validate(sql), sql)

    def test_leading_whitespace_and_case_are_tolerated(self) -> None:
        sql = "   SeLeCt id FROM student"
        self.assertEqual(self.agent.validate(sql), sql)

    def test_drop_statement_is_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("DROP TABLE student;")

    def test_truncate_statement_is_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("TRUNCATE TABLE student;")

    def test_delete_statement_is_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("DELETE FROM student WHERE id = 1;")

    def test_update_statement_is_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("UPDATE student SET gpa = 4.0;")

    def test_insert_statement_is_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("INSERT INTO student (id) VALUES (1);")

    def test_grant_and_revoke_are_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("GRANT ALL ON student TO public;")
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("REVOKE ALL ON student FROM public;")

    def test_non_select_statement_is_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("SHOW TABLES;")

    def test_empty_string_is_rejected(self) -> None:
        with self.assertRaises(UnsafeQueryError):
            self.agent.validate("")

    def test_unsafe_query_error_is_a_value_error(self) -> None:
        # UnsafeQueryError should remain catchable by callers that only
        # expect ValueError, since that is its documented base class.
        self.assertTrue(issubclass(UnsafeQueryError, ValueError))
