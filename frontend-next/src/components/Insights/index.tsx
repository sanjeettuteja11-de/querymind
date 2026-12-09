"use client";

import { BarChart3, AlertCircle, Hash, Percent, List, Zap, Loader2 } from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";
import type { AutoAnalysis, AutoAnalysisInsight } from "@/lib/api";

interface InsightsProps {
  analysis: AutoAnalysis | null;
  loading: boolean;
  sourceName: string;
}

export function Insights({ analysis, loading, sourceName }: InsightsProps) {
  if (loading) {
    return (
      <div className="flex flex-col h-full items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin" />
        <p className="text-sm">Analysing {sourceName}…</p>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="flex flex-col h-full items-center justify-center gap-3 text-muted-foreground px-6 text-center">
        <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center">
          <Zap className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium">Auto-Analysis</p>
        <p className="text-xs">
          Connect a source to see automatic insights: row counts, top values, null percentages, and more.
        </p>
      </div>
    );
  }

  const rowCounts = analysis.insights.filter((i) => i.type === "row_count");
  const topValues = analysis.insights.filter((i) => i.type === "top_values");
  const nullChecks = analysis.insights.filter((i) => i.type === "null_pct");

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="px-3 pt-3 pb-2 border-b border-border">
        <div className="flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-yellow-500" />
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Auto Insights
          </span>
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{analysis.table_count} tables analysed</p>
      </div>

      <div className="p-3 space-y-4">
        {/* Row counts */}
        {rowCounts.length > 0 && (
          <Section title="Row Counts" icon={<Hash className="w-3.5 h-3.5" />}>
            <div className="space-y-1">
              {rowCounts.map((ins) => (
                <div key={ins.table} className="flex items-center justify-between text-sm py-1">
                  <span className="font-mono text-xs text-muted-foreground">{ins.table}</span>
                  <span className="font-semibold tabular-nums">{formatNumber(ins.value ?? 0)}</span>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Top values */}
        {topValues.map((ins) => (
          <Section key={`${ins.table}-${ins.column}`} title={`${ins.table}.${ins.column}`} icon={<List className="w-3.5 h-3.5" />}>
            <div className="space-y-1">
              {(ins.values ?? []).slice(0, 5).map((row, i) => {
                const entries = Object.entries(row);
                const label = String(entries[0]?.[1] ?? "");
                const count = Number(entries[1]?.[1] ?? 0);
                return (
                  <div key={i} className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="truncate text-muted-foreground">{label || "(empty)"}</span>
                        <span className="text-muted-foreground ml-2">{formatNumber(count)}</span>
                      </div>
                      <div className="h-1 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary/40 rounded-full"
                          style={{ width: `${Math.max(5, (count / (Number((ins.values ?? [])[0] ? Object.values((ins.values ?? [])[0])[1] : 1) || 1)) * 100).toFixed(0)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Section>
        ))}

        {/* Null pct */}
        {nullChecks.length > 0 && (
          <Section title="Null Rates" icon={<AlertCircle className="w-3.5 h-3.5" />}>
            <div className="space-y-1">
              {nullChecks.map((ins) => (
                <div key={`${ins.table}-${ins.column}`} className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-muted-foreground flex-1 truncate">{ins.table}.{ins.column}</span>
                  <span
                    className={cn(
                      "font-semibold tabular-nums",
                      (ins.null_pct ?? 0) > 20 ? "text-red-500" : "text-muted-foreground"
                    )}
                  >
                    {ins.null_pct}%
                  </span>
                </div>
              ))}
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2 text-muted-foreground">
        {icon}
        <span className="text-[10px] font-semibold uppercase tracking-wider">{title}</span>
      </div>
      {children}
    </div>
  );
}
