"use client";

import { useEffect, useState } from "react";

const QUERY_TEXT = "show me students with GPA above 3.8";

const SQL_LINES = [
  "SELECT name, gpa, major",
  "FROM   students",
  "WHERE  gpa > 3.8",
  "ORDER  BY gpa DESC;",
];

const RESULTS = [
  { name: "Priya Sharma",   gpa: "3.98", major: "CS" },
  { name: "Arjun Kapoor",   gpa: "3.95", major: "Math" },
  { name: "Wei Liu",        gpa: "3.91", major: "CS" },
  { name: "Diya Nair",      gpa: "3.89", major: "Physics" },
];

function Line({
  children,
  delay,
  className = "",
}: {
  children?: React.ReactNode;
  delay: number;
  className?: string;
}) {
  return (
    <div
      className={`terminal-line ${className}`}
      style={{ animationDelay: `${delay}s` }}
    >
      {children}
    </div>
  );
}

export function TerminalDemo() {
  const [typedChars, setTypedChars] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const startTimer = setTimeout(() => setStarted(true), 400);
    return () => clearTimeout(startTimer);
  }, []);

  useEffect(() => {
    if (!started) return;
    if (typedChars >= QUERY_TEXT.length) return;
    const t = setTimeout(
      () => setTypedChars((c) => c + 1),
      38 + Math.random() * 22
    );
    return () => clearTimeout(t);
  }, [started, typedChars]);

  const typingDone = typedChars >= QUERY_TEXT.length;
  const sqlBaseDelay = typingDone ? 0.4 : (QUERY_TEXT.length * 0.038 + 0.3);

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1117] overflow-hidden shadow-2xl shadow-black/60 font-mono text-sm">
      {/* Window chrome */}
      <div className="flex items-center gap-1.5 px-4 py-3 border-b border-slate-800 bg-[#161b22]">
        <span className="w-3 h-3 rounded-full bg-red-500/70" />
        <span className="w-3 h-3 rounded-full bg-yellow-500/70" />
        <span className="w-3 h-3 rounded-full bg-green-500/70" />
        <span className="ml-3 text-xs text-slate-500 select-none">QueryMind Terminal</span>
      </div>

      {/* Terminal body */}
      <div className="p-5 space-y-1 min-h-[280px]">
        {/* Prompt + typed query */}
        <div className="flex items-start gap-2">
          <span className="text-sky-500 select-none shrink-0">›</span>
          <span className="text-slate-200 break-all">
            {QUERY_TEXT.slice(0, typedChars)}
            {!typingDone && (
              <span className="animate-blink text-sky-400 ml-px">|</span>
            )}
          </span>
        </div>

        {/* Only render rest once typing is done */}
        {typingDone && (
          <>
            {/* Thinking indicator */}
            <div className="h-1" />
            <Line delay={0.1} className="text-slate-500 text-xs">
              Generating SQL...
            </Line>

            <div className="h-1" />

            {/* SQL block */}
            <div className="bg-[#0a0f17] rounded-lg p-3 my-2 space-y-0.5">
              {SQL_LINES.map((line, i) => (
                <Line
                  key={line}
                  delay={sqlBaseDelay + i * 0.08}
                  className="text-cyan-300"
                >
                  {line}
                </Line>
              ))}
            </div>

            {/* Stats row */}
            <Line delay={sqlBaseDelay + 0.6} className="text-slate-500 text-xs flex items-center gap-3">
              <span className="text-green-400">✓</span>
              <span>847 results</span>
              <span className="text-slate-700">·</span>
              <span>18 ms</span>
              <span className="text-slate-700">·</span>
              <span>read-only validated</span>
            </Line>

            {/* Divider */}
            <Line delay={sqlBaseDelay + 0.7} className="border-t border-slate-800 my-1" />

            {/* Results header */}
            <Line
              delay={sqlBaseDelay + 0.75}
              className="grid grid-cols-[1fr_60px_80px] text-xs text-slate-500 uppercase tracking-wider pb-1"
            >
              <span>name</span>
              <span>gpa</span>
              <span>major</span>
            </Line>

            {/* Result rows */}
            {RESULTS.map((r, i) => (
              <Line
                key={r.name}
                delay={sqlBaseDelay + 0.85 + i * 0.08}
                className="grid grid-cols-[1fr_60px_80px] text-xs text-slate-300"
              >
                <span>{r.name}</span>
                <span className="text-sky-400">{r.gpa}</span>
                <span className="text-slate-500">{r.major}</span>
              </Line>
            ))}

            {/* More rows indicator */}
            <Line delay={sqlBaseDelay + 1.2} className="text-xs text-slate-600 pt-1">
              + 843 more rows...
            </Line>
          </>
        )}
      </div>
    </div>
  );
}
