const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Request failed");
  }
  return res.json();
}

export const api = {
  query: (body: { natural_language: string; prior_sql?: string }) =>
    req<QueryResult>("/query", { method: "POST", body: JSON.stringify(body) }),

  schema: () => req<SchemaPayload>("/schema"),

  history: (page = 1) => req<HistoryPage>(`/history?page=${page}`),

  metrics: () => req<Metrics>("/metrics"),

  sources: {
    list: () => req<Source[]>("/sources"),
    create: (body: Record<string, string>) =>
      req<Source>("/sources", { method: "POST", body: JSON.stringify(body) }),
    remove: (id: string) =>
      req<void>(`/sources/${id}`, { method: "DELETE" }),
    analyze: (id: string) =>
      req<AutoAnalysis>(`/sources/${id}/analyze`, { method: "POST" }),
    query: (id: string, natural_language: string) =>
      req<QueryResult>(`/sources/${id}/query`, {
        method: "POST",
        body: JSON.stringify({ natural_language }),
      }),
    upload: (file: File, name: string) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", name);
      return fetch(`${BASE}/api/sources/upload`, { method: "POST", body: fd }).then(r => r.json());
    },
  },
};

// Types
export interface QueryResult {
  sql: string;
  results: Record<string, unknown>[];
  explanation: string;
  execution_time: number;
  tables_used: string[];
  complexity_level: string;
  confidence: number;
  row_count?: number;
  query_log_id?: number;
  validation_error?: string;
  execution_error?: string;
}

export interface SchemaTable {
  name: string;
  columns: { name: string; data_type: string; is_nullable: boolean }[];
}

export interface SchemaPayload {
  tables: SchemaTable[];
  modes: Record<string, string[]>;
}

export interface HistoryPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: { id: number; user_input: string; execution_status: string; created_at: string; execution_time_ms: number }[];
}

export interface Metrics {
  total_queries: number;
  success_rate: number;
  avg_execution_time_ms: number;
  queries_today: number;
}

export interface Source {
  id: string;
  name: string;
  source_type: string;
  created_at?: string;
  last_connected_at?: string | null;
}

export interface AutoAnalysisInsight {
  type: string;
  table: string;
  column?: string;
  value?: number;
  null_pct?: number;
  values?: Record<string, unknown>[];
  label: string;
}

export interface AutoAnalysis {
  insights: AutoAnalysisInsight[];
  table_count: number;
  schema_text: string;
}
