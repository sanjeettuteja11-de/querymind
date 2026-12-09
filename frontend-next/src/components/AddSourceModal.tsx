"use client";

import { useState, useRef } from "react";
import { X, Database, FileText, Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Tab = "postgres" | "file";

interface AddSourceModalProps {
  onClose: () => void;
  onAdd: (source_type: string, fields: Record<string, string>, file?: File) => Promise<void>;
}

export function AddSourceModal({ onClose, onAdd }: AddSourceModalProps) {
  const [tab, setTab] = useState<Tab>("postgres");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: "",
    host: "localhost",
    port: "5432",
    database: "",
    username: "",
    password: "",
  });

  function set(key: string, val: string) {
    setForm((p) => ({ ...p, [key]: val }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (tab === "file") {
        if (!file) throw new Error("Select a file first");
        await onAdd("file", { name: form.name || file.name }, file);
      } else {
        await onAdd("postgres", { ...form, source_type: "postgres" });
      }
      onClose();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-border">
          <h2 className="font-semibold">Add Data Source</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-3 border-b border-border">
          <TabBtn active={tab === "postgres"} onClick={() => setTab("postgres")} icon={<Database className="w-3.5 h-3.5" />} label="PostgreSQL" />
          <TabBtn active={tab === "file"} onClick={() => setTab("file")} icon={<FileText className="w-3.5 h-3.5" />} label="File Upload" />
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3">
          <Field label="Source Name" value={form.name} onChange={(v) => set("name", v)} placeholder="My Database" />

          {tab === "postgres" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Field label="Host" value={form.host} onChange={(v) => set("host", v)} placeholder="localhost" />
                </div>
                <Field label="Port" value={form.port} onChange={(v) => set("port", v)} placeholder="5432" />
              </div>
              <Field label="Database" value={form.database} onChange={(v) => set("database", v)} placeholder="mydb" />
              <Field label="Username" value={form.username} onChange={(v) => set("username", v)} placeholder="postgres" />
              <Field label="Password" value={form.password} onChange={(v) => set("password", v)} type="password" placeholder="••••••••" />
            </>
          )}

          {tab === "file" && (
            <div>
              <label className="text-xs font-medium text-muted-foreground block mb-1.5">File</label>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.xlsx,.xls,.parquet,.json,.jsonl"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full border-2 border-dashed border-border rounded-xl p-5 flex flex-col items-center gap-2 text-sm text-muted-foreground hover:border-primary/40 hover:bg-muted/30 transition-colors"
              >
                <Upload className="w-5 h-5" />
                {file ? (
                  <span className="text-foreground font-medium">{file.name}</span>
                ) : (
                  <span>CSV, Excel, Parquet, JSON</span>
                )}
              </button>
            </div>
          )}

          {error && <p className="text-xs text-destructive">{error}</p>}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Connect Source
          </Button>
        </form>
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors ${
        active ? "bg-muted text-foreground font-medium" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {icon} {label}
    </button>
  );
}

function Field({
  label, value, onChange, placeholder, type = "text",
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground block mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-9 px-3 text-sm bg-muted rounded-lg outline-none focus:ring-1 focus:ring-ring"
      />
    </div>
  );
}
