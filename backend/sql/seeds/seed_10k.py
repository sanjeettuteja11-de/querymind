"""Seed 10,000+ records into QueryMind tables safely (idempotent on semesters)."""
from __future__ import annotations

import os, random
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from faker import Faker
from sqlalchemy import create_engine, text

TARGET_STUDENTS = 10_000
fake = Faker("en_IN")
random.seed()

@dataclass(slots=True)
class DbConfig:
    db_name: str; user: str; password: str; host: str; port: int
    @property
    def url(self):
        return f"postgresql+psycopg://{self.user}:{self.password}@{self.host}:{self.port}/{self.db_name}"

def get_db() -> DbConfig:
    return DbConfig(
        db_name=os.getenv("POSTGRES_DB", "querymind"),
        user=os.getenv("POSTGRES_USER", "querymind"),
        password=os.getenv("POSTGRES_PASSWORD", "querymind"),
        host=os.getenv("POSTGRES_HOST", "localhost"),
        port=int(os.getenv("POSTGRES_PORT", "5432")),
    )

def random_date(start: date, end: date) -> date:
    return start + timedelta(days=random.randint(0, (end - start).days))

def insert_person(conn, person_type: str, idx: int) -> int:
    fn, ln = fake.first_name(), fake.last_name()
    token = datetime.now(timezone.utc).strftime("%f")
    return int(conn.execute(text("""
        INSERT INTO person (first_name, last_name, date_of_birth, gender, email, phone,
            address_line, city, state, postal_code, person_type)
        VALUES (:fn, :ln, :dob, :gender, :email, :phone, :addr, :city, :state, :zip, :pt)
        RETURNING person_id;
    """), {
        "fn": fn, "ln": ln,
        "dob": fake.date_of_birth(minimum_age=17, maximum_age=30),
        "gender": random.choice(["Male", "Female", "Other"]),
        "email": f"{person_type}.{token}.{idx}@querymind.local",
        "phone": fake.phone_number()[:20],
        "addr": fake.street_address(), "city": fake.city(),
        "state": fake.state(), "zip": fake.postcode(),
        "pt": person_type,
    }).scalar_one())

def main():
    engine = create_engine(get_db().url)
    with engine.begin() as conn:
        # --- fetch existing reference data ---
        dept_ids = [r[0] for r in conn.execute(text("SELECT department_id FROM department")).fetchall()]
        existing_students = int(conn.execute(text("SELECT COUNT(*) FROM student")).scalar_one())
        print(f"Existing students: {existing_students}, target: {TARGET_STUDENTS}")

        # --- ensure enough semesters (upsert-safe) ---
        terms = ["Monsoon", "Winter", "Summer"]
        sem_start_month = {"Monsoon": 7, "Winter": 12, "Summer": 5}
        semester_ids = []
        for i in range(20):
            year = 2025 + (i // 3)
            term = terms[i % 3]
            sm = sem_start_month[term]
            start = date(year, sm, 1)
            end = start + timedelta(days=105)
            sid = conn.execute(text("""
                INSERT INTO semester (academic_year, term_name, start_date, end_date, is_current)
                VALUES (:ay, :tn, :sd, :ed, FALSE)
                ON CONFLICT (academic_year, term_name) DO UPDATE
                  SET term_name = EXCLUDED.term_name
                RETURNING semester_id;
            """), {"ay": f"{year}-{year+1}", "tn": term, "sd": start, "ed": end}).scalar_one()
            semester_ids.append(int(sid))
        print(f"Semesters ready: {len(semester_ids)}")

        # --- fetch existing courses ---
        course_ids = [r[0] for r in conn.execute(text("SELECT course_id FROM course")).fetchall()]
        if not course_ids:
            print("No courses found — run seed_data.py first")
            return

        # --- add faculty until we have at least 50 ---
        existing_faculty = [r[0] for r in conn.execute(text("SELECT faculty_id FROM faculty")).fetchall()]
        desigs = ["Assistant Professor", "Associate Professor", "Professor", "Lecturer"]
        specs = ["AI/ML", "Databases", "Networks", "Systems", "Theory", "Security", "HCI"]
        while len(existing_faculty) < 50:
            idx = len(existing_faculty)
            pid = insert_person(conn, "faculty", idx)
            conn.execute(text("""
                INSERT INTO faculty (faculty_id, employee_code, department_id, designation,
                    hire_date, salary, specialization)
                VALUES (:fid, :ec, :did, :desig, :hd, :sal, :spec)
            """), {
                "fid": pid,
                "ec": f"FAC{pid:05d}",
                "did": random.choice(dept_ids),
                "desig": random.choice(desigs),
                "hd": random_date(date(2010, 1, 1), date(2023, 12, 31)),
                "sal": Decimal(str(round(random.uniform(50000, 200000), 2))),
                "spec": random.choice(specs),
            })
            existing_faculty.append(pid)
        print(f"Faculty ready: {len(existing_faculty)}")

        # --- bulk insert students ---
        to_add = max(0, TARGET_STUDENTS - existing_students)
        print(f"Adding {to_add} students…")
        programs = ["undergraduate", "postgraduate", "doctoral"]
        batch_size = 500
        new_student_ids = []
        for i in range(to_add):
            pid = insert_person(conn, "student", existing_students + i)
            year_num = random.randint(1, 4)
            cgpa = Decimal(str(round(random.uniform(5.0, 10.0), 2)))
            conn.execute(text("""
                INSERT INTO student (student_id, roll_number, department_id, admission_date,
                    current_year, program_level, status, cgpa)
                VALUES (:sid, :rn, :did, :ad, :cy, :pl, :st, :cgpa)
            """), {
                "sid": pid,
                "rn": f"STU{pid:07d}",
                "did": random.choice(dept_ids),
                "ad": random_date(date(2019, 6, 1), date(2024, 8, 31)),
                "cy": year_num,
                "pl": random.choice(programs),
                "st": random.choices(["active", "active", "active", "on_leave", "graduated", "dropped"], weights=[6,6,6,1,1,1])[0],
                "cgpa": cgpa,
            })
            new_student_ids.append(pid)
            if (i + 1) % batch_size == 0:
                print(f"  …{i+1}/{to_add} students inserted")

        print(f"Students inserted: {to_add}")

    # --- bulk enrollments in a separate transaction ---
    print("Adding enrollments…")
    enroll_count = 0
    grade_letters = ["O", "A+", "A", "B+", "B", "C", "F", None]
    grade_points =  [10,  9,   8,   7,   6,   5,   4,  None]
    grade_weights = [ 5,  10,  20,  25,  20,  10,   5,     5]

    with engine.begin() as conn2:
        all_student_ids = [r[0] for r in conn2.execute(text("SELECT student_id FROM student ORDER BY RANDOM() LIMIT 10000")).fetchall()]
        section_ids = [r[0] for r in conn2.execute(text("SELECT section_id FROM section")).fetchall()]

        for sid in all_student_ids:
            chosen_sections = random.sample(section_ids, min(random.randint(3, 6), len(section_ids)))
            for sec_id in chosen_sections:
                gi = random.choices(range(len(grade_letters)), weights=grade_weights)[0]
                gl = grade_letters[gi]
                gp = grade_points[gi]
                conn2.execute(text("""
                    INSERT INTO enrollment (student_id, section_id, enrollment_date,
                        enrollment_status, attendance_pct, final_grade_letter, final_grade_points)
                    VALUES (:sid, :secid, :ed, :es, :att, :gl, :gp)
                    ON CONFLICT (student_id, section_id) DO NOTHING;
                """), {
                    "sid": sid, "secid": sec_id,
                    "ed": random_date(date(2020, 1, 1), date(2024, 12, 31)),
                    "es": random.choice(["enrolled", "completed", "completed", "dropped"]),
                    "att": round(random.uniform(50.0, 100.0), 2),
                    "gl": gl, "gp": gp,
                })
                enroll_count += 1
            if enroll_count % 10000 == 0 and enroll_count > 0:
                print(f"  …{enroll_count} enrollments so far")

    print(f"Enrollments added: {enroll_count}")

    # --- query log entries in a separate transaction ---
    with engine.begin() as conn3:
        print("Adding query log entries…")
        prompts = [
            "Show top 10 students by GPA", "Count students by department",
            "List all faculty in CS", "Find courses with most enrollments",
            "Show average GPA per department", "Which students have overdue fees?",
            "List students enrolled this semester", "Show department-wise faculty count",
            "Find students with CGPA above 9", "Show hostel occupancy",
        ]
        for i in range(2000):
            conn3.execute(text("""
                INSERT INTO query_log (user_input, generated_sql, explanation,
                    execution_status, execution_time_ms, result_row_count, created_at)
                VALUES (:ui, :sql, :exp, :es, :et, :rc, :ca);
            """), {
                "ui": random.choice(prompts) + f" #{i}",
                "sql": "SELECT * FROM student LIMIT 10;",
                "exp": "Auto-generated sample query log entry.",
                "es": random.choices(["success","failed"], weights=[9,1])[0],
                "et": random.randint(20, 800),
                "rc": random.randint(0, 500),
                "ca": datetime.now(timezone.utc) - timedelta(minutes=random.randint(0, 43200)),
            })
        print("Query log entries: 2000")

    # Final counts
    with engine.connect() as conn:
        print("\n=== Final Record Counts ===")
        for tbl in ["department","faculty","student","course","enrollment","semester","query_log","person"]:
            cnt = conn.execute(text(f"SELECT COUNT(*) FROM {tbl}")).scalar_one()
            print(f"  {tbl:<15} {cnt:>7,}")

if __name__ == "__main__":
    main()
