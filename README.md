# QueryMind

QueryMind is a schema-aware Natural Language to SQL engine built around a University Management System demo database. It covers the DBMS syllabus end-to-end: ER modeling, relational conversion, normalization, SQL, joins, indexing, ACID transactions, OLAP, ETL, and a Claude-backed NL2SQL layer.

Live demo URL: `pending-deployment`

Add these assets after recording the deployed app:

- `docs/assets/querymind-demo.gif`: user types a query, thinking overlay runs, SQL appears, result rows animate.
- `docs/assets/hero.png`: Three.js landing page hero.
- `docs/assets/app.png`: main query workspace.
- `docs/assets/analytics.png`: D3 analytics dashboard.

## Product

QueryMind lets a user type a question like “Show top 10 students by GPA”. The backend serializes the PostgreSQL schema, generates safe read-only SQL, validates it with `sqlparse`, executes it, stores the attempt in `query_log`, and returns SQL, results, metadata, and a plain-English explanation. The frontend presents this with a 2026-style dark UI: Three.js particles, GSAP transitions, Monaco SQL viewing, schema browsing, D3 charts, custom cursor, theme toggle, and developer easter eggs.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | Angular 18 standalone components, GSAP, Three.js, D3.js, Monaco Editor |
| Backend | Python 3.11+, Django 5, Django REST Framework, Gunicorn |
| Database | PostgreSQL 16, normalized OLTP schema, analytics star schema |
| LLM | Anthropic SDK, `claude-sonnet-4-20250514`, schema-aware prompts |
| Local deployment | Docker Compose, Nginx reverse proxy at `localhost:80` |
| Production target | AWS ECS Fargate, RDS PostgreSQL, S3, CloudFront, Route 53, ACM, ECR, Secrets Manager, CloudWatch, Sentry |

## Run Locally

```bash
cd /Users/apple/querymind
cp .env.example .env
docker compose up --build
```

Open:

- App: `http://localhost`
- API: `http://localhost/api/`
- pgAdmin: `http://localhost:5050`

Seed data:

```bash
docker compose --profile seed run --rm seed
```

Local validation without Docker:

```bash
./scripts/check_local.sh
```

## API Endpoints

- `POST /api/query`: `{ "natural_language": "Show top 10 students by GPA" }`
- `GET /api/query/stream`: SSE stream for the thinking/typewriter animation
- `GET /api/schema`: compact schema serialization for the frontend
- `GET /api/history`: paginated query history
- `GET /api/analytics/rollup`: OLAP rollup as chart-ready JSON
- `POST /api/admin/etl/run`: manually runs incremental ETL
- `GET /api/health`: smoke-test endpoint

## DBMS Deliverables

- ER diagram: [docs/phase-1/step-1.1-er-diagram.md](/Users/apple/querymind/docs/phase-1/step-1.1-er-diagram.md)
- Relational schema: [docs/phase-1/step-1.2-relational-schema.md](/Users/apple/querymind/docs/phase-1/step-1.2-relational-schema.md)
- Normalization audit: [docs/phase-1/step-1.3-normalization-audit.md](/Users/apple/querymind/docs/phase-1/step-1.3-normalization-audit.md)
- DDL: [backend/sql/ddl/01_schema.sql](/Users/apple/querymind/backend/sql/ddl/01_schema.sql), [backend/sql/ddl/02_views.sql](/Users/apple/querymind/backend/sql/ddl/02_views.sql), [backend/sql/ddl/03_indexes.sql](/Users/apple/querymind/backend/sql/ddl/03_indexes.sql)
- Seed script: [backend/sql/seeds/seed_data.py](/Users/apple/querymind/backend/sql/seeds/seed_data.py)
- Demo queries: [backend/sql/queries/demo_queries.sql](/Users/apple/querymind/backend/sql/queries/demo_queries.sql)
- Star schema and OLAP: [backend/sql/warehouse/01_star_schema.sql](/Users/apple/querymind/backend/sql/warehouse/01_star_schema.sql), [backend/sql/warehouse/02_olap_queries.sql](/Users/apple/querymind/backend/sql/warehouse/02_olap_queries.sql)
- Transactions: [backend/core/transactions.py](/Users/apple/querymind/backend/core/transactions.py)
- NL2SQL agent: [backend/core/nl2sql.py](/Users/apple/querymind/backend/core/nl2sql.py)
- REST API: [backend/core/views.py](/Users/apple/querymind/backend/core/views.py)

## Production Deployment

Baseline AWS scaffolding is in [infrastructure/setup_aws.sh](/Users/apple/querymind/infrastructure/setup_aws.sh), [infrastructure/teardown_aws.sh](/Users/apple/querymind/infrastructure/teardown_aws.sh), and [infrastructure/iam-policy-querymind-deploy.json](/Users/apple/querymind/infrastructure/iam-policy-querymind-deploy.json).

Required GitHub Actions secrets:

- `AWS_ACCOUNT_ID`
- `AWS_REGION`
- `AWS_DEPLOY_ROLE_ARN`
- `FRONTEND_BUCKET`
- `CLOUDFRONT_DISTRIBUTION_ID`

## Resume Bullets

- Engineered a full-stack NL2SQL platform with animated Angular frontend (GSAP, Three.js, D3.js, Monaco), Django REST backend, and PostgreSQL schema-aware query execution.
- Implemented schema serialization, Claude-powered SQL generation, `sqlparse` validation, few-shot query-history retrieval, SSE streaming, and read-only execution safeguards.
- Designed normalized OLTP and denormalized OLAP schemas for a university system, including weak entities, ISA hierarchies, indexes, ACID transactions, incremental ETL, and ROLLUP/CUBE analytics.

## 2-Minute Interview Script

“QueryMind is a DBMS plus AI portfolio project. I designed a normalized University Management OLTP schema with `Person -> Student/Faculty/Staff`, `Assessment -> Exam/Assignment`, weak entities like `exam_result`, and indexes tuned for transcript, faculty-load, and payment queries. On top of that I added an analytics star schema with `fact_enrollments` and dimensions for student, course, faculty, department, and time, then wrote incremental ETL and OLAP queries using ROLLUP, CUBE, and GROUPING SETS.

The backend is Django REST. The NL2SQL agent introspects PostgreSQL using information schema, builds a compact schema prompt for Claude, validates generated SQL with `sqlparse`, refuses destructive statements, executes through a read-only path, and logs every attempt. I added an SSE endpoint so the frontend can show token-like progress while the model is working.

For the frontend I chose GSAP for timeline-based interactions because the thinking overlay and landing-to-app transition need sequenced, interruptible motion that is awkward in CSS-only animation. I chose D3 instead of Chart.js because the analytics dashboard needs custom animated SVG marks and OLAP-specific interaction, not generic chart components. I used Monaco because the generated SQL is part of the learning experience; showing it in a VS Code-quality editor makes the app feel like a serious developer tool rather than a form-based demo.”
