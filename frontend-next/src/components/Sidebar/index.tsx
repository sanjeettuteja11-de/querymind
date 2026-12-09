"use client";

import { useState } from "react";
import {
  Database, FileText, ChevronDown, ChevronRight,
  Plus, Trash2, Zap, RefreshCw, Upload, Server
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { SchemaTable, Source } from "@/lib/api";

interface SidebarProps {
  sources: Source[];
  activeSourceId: string | null;
  defaultSchema: SchemaTable[];
  onSelectSource: (id: string | null) => void;
  onAddSource: () => void;
  onRemoveSource: (id: string) => void;
  onAnalyzeSource: (id: string) => void;
  onSelectTable: (table: string) => void;
}

export function Sidebar({
  sources,
  activeSourceId,
  defaultSchema,
  onSelectSource,
  onAddSource,
  onRemoveSource,
  onAnalyzeSource,
  onSelectTable,
}: SidebarProps) {
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});

  function toggleTable(name: string) {
    setExpandedTables((p) => ({ ...p, [name]: !p[name] }));
  }

  return (
    <aside className="flex flex-col h-full border-r border-border bg-background">
      {/* Header */}
      <div className="px-3 pt-3 pb-2 border-b border-border">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Data Sources
          </span>
          <Button size="icon" variant="ghost" onClick={onAddSource} title="Add source">
            <Plus className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Built-in DB */}
        <div className="p-2">
          <button
            onClick={() => onSelectSource(null)}
            className={cn(
              "w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
              activeSourceId === null ? "bg-muted" : "hover:bg-muted/50"
            )}
          >
            <Server className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
            <span className="flex-1 text-left truncate font-medium">QueryMind DB</span>
            <Badge variant="success" className="text-[10px]">live</Badge>
          </button>
        </div>

        {/* External sources */}
        {sources.map((src) => (
          <div key={src.id} className="p-2 pt-0">
            <div
              className={cn(
                "group flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors cursor-pointer",
                activeSourceId === src.id ? "bg-muted" : "hover:bg-muted/50"
              )}
              onClick={() => onSelectSource(src.id)}
            >
              {src.source_type === "file" ? (
                <FileText className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
              ) : (
                <Database className="w-3.5 h-3.5 text-purple-500 flex-shrink-0" />
              )}
              <span className="flex-1 truncate">{src.name}</span>
              <div className="hidden group-hover:flex items-center gap-1">
                <button
                  onClick={(e) => { e.stopPropagation(); onAnalyzeSource(src.id); }}
                  className="p-0.5 rounded hover:bg-accent"
                  title="Run auto-analysis"
                >
                  <Zap className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); onRemoveSource(src.id); }}
                  className="p-0.5 rounded hover:bg-destructive/10 text-destructive"
                  title="Remove source"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}

        {/* Schema tree */}
        {activeSourceId === null && defaultSchema.length > 0 && (
          <div className="border-t border-border mt-1 pt-2">
            <div className="px-3 pb-1">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Tables ({defaultSchema.length})
              </span>
            </div>
            {defaultSchema.map((table) => (
              <div key={table.name} className="px-2">
                <button
                  onClick={() => { toggleTable(table.name); onSelectTable(table.name); }}
                  className="w-full flex items-center gap-1.5 rounded-md px-2 py-1 text-sm hover:bg-muted/50 transition-colors"
                >
                  {expandedTables[table.name] ? (
                    <ChevronDown className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                  ) : (
                    <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                  )}
                  <span className="font-mono text-xs flex-1 text-left">{table.name}</span>
                  <span className="text-[10px] text-muted-foreground">{table.columns.length}</span>
                </button>
                {expandedTables[table.name] && (
                  <div className="ml-5 pb-1">
                    {table.columns.map((col) => (
                      <div
                        key={col.name}
                        className="flex items-center gap-1.5 py-0.5 px-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <span className="font-mono">{col.name}</span>
                        <span className="text-[10px] opacity-60 truncate">{col.data_type}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
