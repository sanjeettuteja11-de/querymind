"""Service helpers for QueryMind."""
from __future__ import annotations

from dataclasses import dataclass
from time import perf_counter

from django.db import connection

from .nl2sql import NL2SQLAgent, serialize_schema


BASELINE_SCHEMA = {
    "tables": [
        {
            "name": "department",
            "columns": [
                {"name": "department_id", "type": "bigint", "constraints": ["pk"]},
                {"name": "department_code", "type": "varchar(20)", "constraints": ["unique"]},
                {"name": "department_name", "type": "varchar(120)", "constraints": ["not null"]},
            ],
        },
        {
            "name": "student",
            "columns": [
                {"name": "student_id", "type": "bigint", "constraints": ["pk"]},
                {"name": "roll_number", "type": "varchar(30)", "constraints": ["unique"]},
                {"name": "department_id", "type": "bigint", "constraints": ["fk -> department.department_id"]},
                {"name": "cgpa", "type": "numeric(3,2)", "constraints": []},
            ],
        },
        {
            "name": "course",
            "columns": [
                {"name": "course_id", "type": "bigint", "constraints": ["pk"]},
                {"name": "course_code", "type": "varchar(20)", "constraints": ["unique"]},
                {"name": "department_id", "type": "bigint", "constraints": ["fk -> department.department_id"]},
                {"name": "credits", "type": "integer", "constraints": ["not null"]},
            ],
        },
        {
            "name": "section",
            "columns": [
                {"name": "section_id", "type": "bigint", "constraints": ["pk"]},
                {"name": "course_id", "type": "bigint", "constraints": ["fk -> course.course_id"]},
                {"name": "faculty_id", "type": "bigint", "constraints": ["fk -> faculty.faculty_id"]},
                {"name": "semester_id", "type": "bigint", "constraints": ["fk -> semester.semester_id"]},
            ],
        },
        {
            "name": "enrollment",
            "columns": [
                {"name": "enrollment_id", "type": "bigint", "constraints": ["pk"]},
                {"name": "student_id", "type": "bigint", "constraints": ["fk -> student.student_id"]},
                {"name": "section_id", "type": "bigint", "constraints": ["fk -> section.section_id"]},
                {"name": "final_grade_points", "type": "numeric(4,2)", "constraints": []},
            ],
        },
    ],
    "views": [
        "student_transcript",
        "faculty_load",
        "department_summary",
    ],
}


@dataclass(slots=True)
class GeneratedQuery:
    """Response payload returned by the baseline query generator."""

    sql: str
    explanation: str
    results: list[dict[str, object]]
    tables_used: list[str]
    execution_time_ms: int


def execute_demo_sql(sql: str, params: list[object] | None = None) -> list[dict[str, object]]:
    """Execute a deterministic read-only demo SQL template."""
    with connection.cursor() as cursor:
        cursor.execute(sql, params or [])
        columns = [column[0] for column in cursor.description]
        return [dict(zip(columns, row, strict=True)) for row in cursor.fetchall()]


def get_schema_payload() -> dict[str, object]:
    """Return a compact schema payload for the frontend."""
    payload = dict(BASELINE_SCHEMA)
    payload["serialized"] = serialize_schema(include_views=True)
    return payload


def generate_demo_query(natural_language: str) -> GeneratedQuery:
    """Generate and execute a safe deterministic SQL response for local demos."""
    start = perf_counter()
    normalized = natural_language.lower()

    if "unpaid" in normalized or "overdue" in normalized or "outstanding" in normalized:
        sql = (
            "SELECT s.roll_number, d.department_name, fi.invoice_number, fi.total_amount, fi.status, fi.due_date "
            "FROM fee_invoice AS fi "
            "JOIN student AS s ON s.student_id = fi.student_id "
            "JOIN department AS d ON d.department_id = s.department_id "
            "WHERE fi.status IN ('unpaid', 'overdue', 'partial') "
            "ORDER BY fi.due_date ASC, fi.total_amount DESC "
            "LIMIT 25;"
        )
        tables_used = ["fee_invoice", "student", "department"]
        explanation = "Finds unpaid, overdue, and partially paid invoices with student and department context."
    elif "fee" in normalized or "payment" in normalized or "revenue" in normalized or "scholarship" in normalized:
        sql = (
            "SELECT sem.academic_year, sem.term_name, "
            "ROUND(SUM(fi.total_amount), 2) AS invoiced_amount, "
            "ROUND(COALESCE(SUM(fp.amount_paid), 0), 2) AS paid_amount, "
            "COUNT(DISTINCT fi.invoice_id) AS invoice_count "
            "FROM fee_invoice AS fi "
            "JOIN semester AS sem ON sem.semester_id = fi.semester_id "
            "LEFT JOIN fee_payment AS fp ON fp.invoice_id = fi.invoice_id AND fp.payment_status = 'success' "
            "GROUP BY sem.academic_year, sem.term_name "
            "ORDER BY paid_amount DESC "
            "LIMIT 25;"
        )
        tables_used = ["fee_invoice", "fee_payment", "semester"]
        explanation = "Aggregates invoiced and paid fee amounts by semester."
    elif "hostel" in normalized or "room" in normalized or "occupancy" in normalized:
        sql = (
            "SELECT h.hostel_name, h.hostel_type, h.capacity, COUNT(ha.allotment_id) AS active_allotments, "
            "ROUND((COUNT(ha.allotment_id)::NUMERIC / NULLIF(h.capacity, 0)) * 100, 2) AS occupancy_pct "
            "FROM hostel AS h "
            "LEFT JOIN hostel_room AS hr ON hr.hostel_id = h.hostel_id "
            "LEFT JOIN hostel_allotment AS ha ON ha.room_id = hr.room_id AND ha.status = 'active' "
            "GROUP BY h.hostel_id, h.hostel_name, h.hostel_type, h.capacity "
            "ORDER BY occupancy_pct DESC NULLS LAST, active_allotments DESC "
            "LIMIT 25;"
        )
        tables_used = ["hostel", "hostel_room", "hostel_allotment"]
        explanation = "Shows hostel capacity and active allotment-based occupancy."
    elif "faculty" in normalized or "professor" in normalized or "teaching" in normalized or "workload" in normalized:
        sql = (
            "SELECT f.employee_code, p.first_name || ' ' || p.last_name AS faculty_name, "
            "d.department_name, f.designation, COUNT(sec.section_id) AS sections_taught "
            "FROM faculty AS f "
            "JOIN person AS p ON p.person_id = f.faculty_id "
            "JOIN department AS d ON d.department_id = f.department_id "
            "LEFT JOIN section AS sec ON sec.faculty_id = f.faculty_id "
            "GROUP BY f.faculty_id, f.employee_code, p.first_name, p.last_name, d.department_name, f.designation "
            "ORDER BY sections_taught DESC, faculty_name ASC "
            "LIMIT 25;"
        )
        tables_used = ["faculty", "person", "department", "section"]
        explanation = "Calculates faculty teaching load by counting assigned sections."
    elif "course" in normalized or "prerequisite" in normalized:
        course_filters: list[str] = []
        if "core" in normalized:
            course_filters.append("c.course_type = 'core'")
        elif "elective" in normalized:
            course_filters.append("c.course_type = 'elective'")
        elif "lab" in normalized:
            course_filters.append("c.course_type = 'lab'")
        elif "seminar" in normalized:
            course_filters.append("c.course_type = 'seminar'")
        if "four" in normalized or "4 credit" in normalized or "4-credit" in normalized:
            course_filters.append("c.credits = 4")
        elif "three" in normalized or "3 credit" in normalized or "3-credit" in normalized:
            course_filters.append("c.credits = 3")
        where_clause = f"WHERE {' AND '.join(course_filters)} " if course_filters else ""
        sql = (
            "SELECT c.course_code, c.course_title, d.department_name, c.credits, c.course_type, "
            "COUNT(cp.prerequisite_course_id) AS prerequisite_count "
            "FROM course AS c "
            "JOIN department AS d ON d.department_id = c.department_id "
            "LEFT JOIN course_prerequisite AS cp ON cp.course_id = c.course_id "
            f"{where_clause}"
            "GROUP BY c.course_id, c.course_code, c.course_title, d.department_name, c.credits, c.course_type "
            "ORDER BY prerequisite_count DESC, c.course_code ASC "
            "LIMIT 25;"
        )
        tables_used = ["course", "department", "course_prerequisite"]
        explanation = "Lists courses with department, credit, type, and prerequisite counts."
    elif "exam" in normalized or "assignment" in normalized or "assessment" in normalized or "marks" in normalized:
        sql = (
            "SELECT c.course_code, a.title, a.assessment_type, "
            "ROUND(AVG(er.marks_obtained), 2) AS avg_exam_marks, COUNT(er.student_id) AS evaluated_students "
            "FROM assessment AS a "
            "JOIN section AS sec ON sec.section_id = a.section_id "
            "JOIN course AS c ON c.course_id = sec.course_id "
            "LEFT JOIN exam AS ex ON ex.exam_id = a.assessment_id "
            "LEFT JOIN exam_result AS er ON er.exam_id = ex.exam_id "
            "GROUP BY c.course_code, a.title, a.assessment_type "
            "ORDER BY evaluated_students DESC, avg_exam_marks DESC NULLS LAST "
            "LIMIT 25;"
        )
        tables_used = ["assessment", "exam", "exam_result", "section", "course"]
        explanation = "Summarizes assessment and exam performance by course."
    elif "grade" in normalized or "gpa" in normalized or "cgpa" in normalized or "rank" in normalized or "top" in normalized:
        sql = (
            "SELECT s.roll_number, p.first_name || ' ' || p.last_name AS student_name, "
            "d.department_name, s.cgpa, "
            "RANK() OVER (PARTITION BY d.department_id ORDER BY s.cgpa DESC NULLS LAST) AS department_rank "
            "FROM student AS s "
            "JOIN person AS p ON p.person_id = s.student_id "
            "JOIN department AS d ON d.department_id = s.department_id "
            "ORDER BY s.cgpa DESC NULLS LAST, s.roll_number ASC "
            "LIMIT 25;"
        )
        tables_used = ["student", "person", "department"]
        explanation = "Ranks students by CGPA while showing department context."
    elif "enrollment" in normalized or "attendance" in normalized or "section" in normalized:
        sql = (
            "SELECT d.department_name, c.course_code, sem.academic_year, sem.term_name, "
            "COUNT(e.enrollment_id) AS enrollments, ROUND(AVG(e.attendance_pct), 2) AS avg_attendance "
            "FROM enrollment AS e "
            "JOIN section AS sec ON sec.section_id = e.section_id "
            "JOIN course AS c ON c.course_id = sec.course_id "
            "JOIN department AS d ON d.department_id = c.department_id "
            "JOIN semester AS sem ON sem.semester_id = sec.semester_id "
            "GROUP BY d.department_name, c.course_code, sem.academic_year, sem.term_name "
            "ORDER BY enrollments DESC, avg_attendance DESC NULLS LAST "
            "LIMIT 25;"
        )
        tables_used = ["enrollment", "section", "course", "department", "semester"]
        explanation = "Aggregates enrollment and attendance by course and semester."
    elif "history" in normalized or "query" in normalized:
        sql = (
            "SELECT user_input, execution_status, execution_time_ms, result_row_count, created_at "
            "FROM query_log "
            "ORDER BY created_at DESC "
            "LIMIT 25;"
        )
        tables_used = ["query_log"]
        explanation = "Returns the most recent QueryMind query history entries."
    elif "department" in normalized or "count" in normalized or "summary" in normalized:
        sql = (
            "SELECT d.department_name, COUNT(*) AS student_count "
            "FROM department AS d "
            "LEFT JOIN student AS s ON s.department_id = d.department_id "
            "GROUP BY d.department_name "
            "ORDER BY student_count DESC, d.department_name ASC "
            "LIMIT 25;"
        )
        tables_used = ["department", "student"]
        explanation = "Counts students by department using a LEFT JOIN and GROUP BY."
    else:
        sql = (
            "SELECT s.roll_number, p.first_name || ' ' || p.last_name AS student_name, d.department_name, s.cgpa "
            "FROM student AS s "
            "JOIN person AS p ON p.person_id = s.student_id "
            "JOIN department AS d ON d.department_id = s.department_id "
            "ORDER BY s.cgpa DESC, s.roll_number ASC "
            "LIMIT 25;"
        )
        tables_used = ["student", "person", "department"]
        explanation = "Returns top students by CGPA with name and department context."

    results = execute_demo_sql(sql)
    execution_time_ms = int((perf_counter() - start) * 1000)
    return GeneratedQuery(
        sql=sql,
        explanation=explanation,
        results=results,
        tables_used=tables_used,
        execution_time_ms=execution_time_ms,
    )


def run_querymind_query(natural_language: str) -> dict[str, object]:
    """Run the NL2SQL workflow with a fallback to demo SQL when needed."""
    start = perf_counter()
    agent = NL2SQLAgent()
    try:
        payload = agent.run_with_retries(natural_language)
        payload["execution_time"] = int((perf_counter() - start) * 1000)
        return payload
    except Exception:
        fallback = generate_demo_query(natural_language)
        return {
            "sql": fallback.sql,
            "results": fallback.results,
            "explanation": fallback.explanation,
            "tables_used": fallback.tables_used,
            "complexity_level": "fallback",
            "execution_time": int((perf_counter() - start) * 1000),
        }
