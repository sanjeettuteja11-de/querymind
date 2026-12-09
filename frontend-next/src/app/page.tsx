"use client";

import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { TerminalDemo } from "@/components/TerminalDemo";
import { ScrollAnimations } from "@/components/ScrollAnimations";

const DEMO_QUERIES = [
  "Top 10 students by GPA",
  "Avg salary by department",
  "Enrollment trends last 3 years",
  "Students in 5+ courses",
];

const STEPS = [
  {
    n: "01",
    title: "Connect",
    body: "Paste your database credentials or drop a CSV, Excel, Parquet, or JSON file. QueryMind reads the schema and builds a full picture of your data.",
  },
  {
    n: "02",
    title: "Ask",
    body: "Type a question in plain English. No query syntax, no joins to remember. QueryMind translates the intent, not just the words.",
  },
  {
    n: "03",
    title: "Understand",
    body: "Get the generated SQL, the full results table, an explanation of what ran, and auto-insights on distribution, nulls, and top values — all at once.",
  },
];

const CONNECTORS = [
  {
    label: "PostgreSQL",
    sub: "Full SQLAlchemy connector with schema introspection",
    active: true,
  },
  {
    label: "CSV / TSV",
    sub: "In-memory DuckDB engine, no server needed",
    active: true,
  },
  {
    label: "Excel (.xlsx / .xls)",
    sub: "openpyxl sheet reader with multi-tab support",
    active: true,
  },
  {
    label: "Parquet",
    sub: "Apache Arrow columnar format via pyarrow",
    active: true,
  },
  {
    label: "JSON / JSONL",
    sub: "Nested records flattened for query",
    active: true,
  },
  {
    label: "MySQL",
    sub: "SQLAlchemy driver — coming next",
    active: false,
  },
];

const SAFETY = [
  "DROP TABLE",
  "DELETE",
  "INSERT",
  "ALTER",
  "TRUNCATE",
  "GRANT",
];

export default function Home() {
  return (
    <>
      <ScrollAnimations />

      <main className="min-h-screen bg-background">

        {/* ─── Nav ───────────────────────────────────────── */}
        <nav className="site-nav">
          <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
            <span className="font-semibold text-sm tracking-tight text-slate-100">
              QueryMind
            </span>
            <Link href="/workspace" className="btn btn-primary" style={{ padding: "7px 18px", fontSize: "0.875rem" }}>
              Open Workspace <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </nav>

        {/* ─── Hero ──────────────────────────────────────── */}
        <section className="relative pt-32 pb-24 px-6 overflow-hidden">
          <div className="dot-grid absolute inset-0 opacity-40 pointer-events-none" />
          <div className="hero-orb hero-orb-1" />
          <div className="hero-orb hero-orb-2" />

          <div className="relative max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-[55%_1fr] gap-12 lg:gap-16 items-center">

              {/* Left column */}
              <div>
                <h1
                  className="text-5xl sm:text-6xl lg:text-[4.5rem] font-bold tracking-tight leading-[1.0] text-slate-50 mb-6"
                  style={{ animation: "enter 220ms cubic-bezier(0.23,1,0.32,1) both" }}
                >
                  Query your data<br />
                  in <span className="text-blue-400">plain English.</span>
                </h1>

                <p
                  className="text-lg text-slate-400 leading-relaxed max-w-[42ch] mb-8"
                  style={{ animation: "enter 220ms cubic-bezier(0.23,1,0.32,1) 70ms both" }}
                >
                  Connect a database or upload a file. Ask a question. QueryMind
                  generates SQL, runs it safely, and shows what the data says — all at once.
                </p>

                <div
                  className="flex flex-wrap gap-3 mb-10"
                  style={{ animation: "enter 220ms cubic-bezier(0.23,1,0.32,1) 140ms both" }}
                >
                  <Link href="/workspace" className="btn btn-primary">
                    Open Workspace <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href="https://github.com/sanjeettuteja11/querymind"
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost"
                  >
                    GitHub <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Demo query chips — plain language, not code */}
                <div
                  className="flex flex-wrap gap-2"
                  style={{ animation: "enter 220ms cubic-bezier(0.23,1,0.32,1) 200ms both" }}
                >
                  {DEMO_QUERIES.map((q) => (
                    <Link
                      key={q}
                      href={`/workspace?q=${encodeURIComponent(q)}`}
                      className="demo-chip"
                    >
                      {q} →
                    </Link>
                  ))}
                </div>
              </div>

              {/* Right column — the product itself */}
              <div
                className="lg:translate-y-2"
                style={{ animation: "enter 300ms cubic-bezier(0.23,1,0.32,1) 100ms both" }}
              >
                <TerminalDemo />
              </div>

            </div>
          </div>
        </section>

        {/* ─── How it works ──────────────────────────────── */}
        <section className="px-6 py-24 border-t border-white/[0.05]">
          <div className="max-w-6xl mx-auto">

            <h2 className="text-3xl sm:text-4xl font-bold text-slate-50 mb-16 leading-tight tracking-tight gsap-heading">
              Three steps from question to result.
            </h2>

            <div className="grid sm:grid-cols-3 gap-8 gsap-reveal-stagger">
              {STEPS.map((s) => (
                <div key={s.n} className="step-card">
                  <span className="block text-5xl font-bold text-slate-800/80 mb-5 font-mono select-none tabular-nums">
                    {s.n}
                  </span>
                  <h3 className="text-xl font-semibold text-slate-100 mb-3">{s.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── Connectors ────────────────────────────────── */}
        <section className="px-6 py-24 border-t border-white/[0.05] bg-[#0a0f1a]">
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-[42%_1fr] gap-16 items-start">

              <div>
                <h2 className="text-3xl sm:text-4xl font-bold text-slate-50 mb-6 leading-tight tracking-tight gsap-heading">
                  Connect what you have.
                </h2>
                <p className="text-slate-400 leading-relaxed gsap-reveal">
                  QueryMind works with live databases via SQLAlchemy and with uploaded
                  files processed by an in-memory DuckDB engine. No ETL pipelines, no
                  infrastructure changes required.
                </p>
              </div>

              <ul className="divide-y divide-white/[0.05] gsap-reveal-stagger">
                {CONNECTORS.map((c) => (
                  <li
                    key={c.label}
                    className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <span
                      className="mt-1.5 w-2 h-2 rounded-full shrink-0"
                      style={{ background: c.active ? "#3b82f6" : "#334155" }}
                    />
                    <div>
                      <span
                        className="font-medium text-sm"
                        style={{ color: c.active ? "#93c5fd" : "#475569" }}
                      >
                        {c.label}
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">{c.sub}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ─── Safety ────────────────────────────────────── */}
        <section className="px-6 py-24 border-t border-white/[0.05]">
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-[1fr_42%] gap-16 items-center">

              {/* Left — AST filter visual */}
              <div className="safety-panel gsap-reveal">
                <p className="text-xs text-slate-500 mb-5 tracking-wider uppercase font-mono">
                  sqlglot AST filter — blocked statement types
                </p>
                <div className="space-y-2.5 mb-6">
                  {SAFETY.map((s) => (
                    <div key={s} className="flex items-center gap-3">
                      <span className="text-red-400/80 text-xs font-mono">✕</span>
                      <span className="text-slate-500 font-mono text-sm">{s}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-4 border-t border-white/[0.05]">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-green-400 text-xs font-mono">✓</span>
                    <span className="text-green-400 font-mono text-sm font-medium">SELECT — always allowed</span>
                  </div>
                  <p className="text-xs text-slate-600 ml-6 font-mono">
                    Validated on every query before execution
                  </p>
                </div>
              </div>

              {/* Right — copy */}
              <div>
                <h2 className="text-3xl sm:text-4xl font-bold text-slate-50 mb-6 leading-tight tracking-tight gsap-heading">
                  Read-only by design.
                </h2>
                <p className="text-slate-400 leading-relaxed gsap-reveal">
                  Every SQL statement is parsed with sqlglot before execution.
                  DROP, DELETE, INSERT, UPDATE, TRUNCATE, ALTER, and GRANT are
                  blocked at the AST level — by statement type, not by pattern
                  matching. The connection runs in a read-only transaction.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Stack ─────────────────────────────────────── */}
        <section className="px-6 py-24 border-t border-white/[0.05] bg-[#0a0f1a]">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-50 mb-12 leading-tight tracking-tight gsap-heading">
              A real pipeline,<br />not a wrapper.
            </h2>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.04] rounded-xl overflow-hidden gsap-reveal-stagger">
              {[
                {
                  layer: "Frontend",
                  items: ["Next.js 15", "TypeScript", "Tailwind CSS", "shadcn/ui"],
                },
                {
                  layer: "Agent pipeline",
                  items: [
                    "LangGraph StateGraph",
                    "4 nodes: schema → generate → validate → execute",
                    "Claude claude-sonnet-4-5",
                    "Fallback demo mode",
                  ],
                },
                {
                  layer: "Backend",
                  items: [
                    "Django REST Framework",
                    "SQLAlchemy connectors",
                    "DuckDB in-memory",
                    "Fernet credential encryption",
                  ],
                },
                {
                  layer: "Safety",
                  items: [
                    "sqlglot AST validation",
                    "Read-only transactions",
                    "SET TRANSACTION READ ONLY",
                    "6 blocked statement types",
                  ],
                },
              ].map((col) => (
                <div key={col.layer} className="stack-col">
                  <p className="text-xs text-blue-400/80 font-mono tracking-wider uppercase mb-4">
                    {col.layer}
                  </p>
                  <ul className="space-y-2.5">
                    {col.items.map((item) => (
                      <li key={item} className="text-sm text-slate-400 leading-snug">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── CTA ───────────────────────────────────────── */}
        <section className="cta-section px-6 py-28">
          <div className="max-w-6xl mx-auto text-center">
            <h2 className="text-4xl sm:text-5xl font-bold text-white mb-5 leading-tight tracking-tight gsap-heading">
              Your data already has the answers.
            </h2>
            <p className="text-blue-200/70 mb-10 max-w-[36ch] mx-auto text-lg gsap-reveal">
              Connect a source and get your first insight in under a minute.
            </p>
            <div className="flex flex-wrap justify-center gap-4 gsap-reveal">
              <Link
                href="/workspace"
                className="btn"
                style={{
                  background: "#fff",
                  color: "#1e3a8a",
                  padding: "13px 28px",
                  fontSize: "1rem",
                }}
              >
                Open Workspace <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="https://github.com/sanjeettuteja11/querymind"
                target="_blank"
                rel="noreferrer"
                className="btn"
                style={{
                  background: "transparent",
                  color: "#bfdbfe",
                  border: "1px solid rgba(191,219,254,0.3)",
                  padding: "13px 28px",
                  fontSize: "1rem",
                }}
              >
                View Source <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </section>

        {/* ─── Footer ────────────────────────────────────── */}
        <footer className="border-t border-white/[0.05] px-6 py-8">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
            <div className="space-y-1">
              <p className="text-slate-400 font-medium">QueryMind 2.0</p>
              <p>AI Data Workspace · Portfolio project</p>
            </div>
            <div className="text-right space-y-1">
              <p className="text-slate-400">Built by Sanjeet Singh Tuteja</p>
              <p>Django · LangGraph · Next.js · DuckDB</p>
            </div>
          </div>
        </footer>

      </main>
    </>
  );
}
