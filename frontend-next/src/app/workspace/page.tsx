"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Database, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Moon, Sun } from "lucide-react";
import Link from "next/link";

import { Sidebar } from "@/components/Sidebar";
import { Chat } from "@/components/Chat";
import { Insights } from "@/components/Insights";
import { AddSourceModal } from "@/components/AddSourceModal";
import { api } from "@/lib/api";
import type { AutoAnalysis, QueryResult, SchemaPayload, Source } from "@/lib/api";

function WorkspaceInner() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? undefined;

  const [sources, setSources] = useState<Source[]>([]);
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null);
  const [schema, setSchema] = useState<SchemaPayload>({ tables: [], modes: {} });
  const [analysis, setAnalysis] = useState<AutoAnalysis | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [showAddSource, setShowAddSource] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    api.schema().then(setSchema).catch(() => {});
    api.sources.list().then(setSources).catch(() => {});
  }, []);

  const handleQuery = useCallback(
    async (nl: string, sourceId: string | null): Promise<QueryResult> => {
      if (sourceId) {
        return api.sources.query(sourceId, nl);
      }
      return api.query({ natural_language: nl });
    },
    []
  );

  async function handleAnalyzeSource(id: string) {
    setAnalysisLoading(true);
    setRightOpen(true);
    try {
      const result = await api.sources.analyze(id);
      setAnalysis(result);
      toast.success("Auto-analysis complete");
    } catch (err: unknown) {
      toast.error((err as Error).message);
    } finally {
      setAnalysisLoading(false);
    }
  }

  async function handleAddSource(type: string, fields: Record<string, string>, file?: File) {
    if (type === "file" && file) {
      const result = await api.sources.upload(file, fields.name || file.name);
      setSources((p) => [...p, result]);
      toast.success(`${result.name} added`);
    } else {
      const result = await api.sources.create({ source_type: type, ...fields });
      setSources((p) => [...p, result]);
      toast.success(`${result.name} connected`);
    }
  }

  async function handleRemoveSource(id: string) {
    await api.sources.remove(id);
    setSources((p) => p.filter((s) => s.id !== id));
    if (activeSourceId === id) setActiveSourceId(null);
    toast.success("Source removed");
  }

  const activeName = sources.find((s) => s.id === activeSourceId)?.name ?? "QueryMind DB";

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Top bar */}
      <header className="h-11 border-b border-border flex items-center px-3 gap-3 flex-shrink-0">
        <Link href="/" className="flex items-center gap-1.5 mr-2">
          <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
            <Database className="w-3.5 h-3.5 text-primary-foreground" />
          </div>
          <span className="text-sm font-semibold hidden sm:block">QueryMind</span>
        </Link>

        <div className="h-5 w-px bg-border" />

        <span className="text-xs text-muted-foreground truncate max-w-[200px]">{activeName}</span>

        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setDark((d) => !d)}
            className="p-1.5 rounded-md hover:bg-muted transition-colors"
          >
            {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setLeftOpen((v) => !v)}
            className="p-1.5 rounded-md hover:bg-muted transition-colors"
            title={leftOpen ? "Hide sidebar" : "Show sidebar"}
          >
            {leftOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setRightOpen((v) => !v)}
            className="p-1.5 rounded-md hover:bg-muted transition-colors"
            title={rightOpen ? "Hide insights" : "Show insights"}
          >
            {rightOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Three-panel body */}
      <div className="flex flex-1 min-h-0">
        {/* Left sidebar */}
        {leftOpen && (
          <div className="w-56 flex-shrink-0 overflow-hidden">
            <Sidebar
              sources={sources}
              activeSourceId={activeSourceId}
              defaultSchema={schema.tables}
              onSelectSource={setActiveSourceId}
              onAddSource={() => setShowAddSource(true)}
              onRemoveSource={handleRemoveSource}
              onAnalyzeSource={handleAnalyzeSource}
              onSelectTable={() => {}}
            />
          </div>
        )}

        {/* Center: chat */}
        <div className="flex-1 min-w-0 border-x border-border overflow-hidden">
          <Chat
            sourceId={activeSourceId}
            onQuery={handleQuery}
            initialQuery={initialQuery}
          />
        </div>

        {/* Right: insights */}
        {rightOpen && (
          <div className="w-64 flex-shrink-0 overflow-hidden">
            <Insights
              analysis={analysis}
              loading={analysisLoading}
              sourceName={activeName}
            />
          </div>
        )}
      </div>

      {showAddSource && (
        <AddSourceModal
          onClose={() => setShowAddSource(false)}
          onAdd={handleAddSource}
        />
      )}
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense>
      <WorkspaceInner />
    </Suspense>
  );
}
