"use client";

import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn, formatMs, formatNumber } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { QueryResult } from "@/lib/api";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  result?: QueryResult;
  timestamp: Date;
}

interface ChatProps {
  sourceId: string | null;
  onQuery: (nl: string, sourceId: string | null) => Promise<QueryResult>;
  initialQuery?: string;
}

export function Chat({ sourceId, onQuery, initialQuery }: ChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState(initialQuery ?? "");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (initialQuery) {
      setInput(initialQuery);
      inputRef.current?.focus();
    }
  }, [initialQuery]);

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const nl = input.trim();
    if (!nl || loading) return;

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: nl, timestamp: new Date() };
    setMessages((p) => [...p, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const result = await onQuery(nl, sourceId);
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.explanation,
        result,
        timestamp: new Date(),
      };
      setMessages((p) => [...p, assistantMsg]);
    } catch (err: unknown) {
      setMessages((p) => [
        ...p,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: (err as Error).message ?? "Query failed.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center mb-4">
              <Send className="w-5 h-5 text-muted-foreground" />
            </div>
            <p className="font-medium mb-1">Ask anything about your data</p>
            <p className="text-sm text-muted-foreground">
              Type a question in plain English and QueryMind will generate and run the SQL for you.
            </p>
            <div className="flex flex-wrap gap-2 mt-4 justify-center">
              {["Show top 10 students by GPA", "List departments with budget > 1M", "Count active students per year"].map((q) => (
                <button
                  key={q}
                  onClick={() => setInput(q)}
                  className="text-xs text-muted-foreground border border-border rounded-lg px-3 py-1.5 hover:bg-muted transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}>
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                <span className="text-[10px] font-bold text-primary-foreground">QM</span>
              </div>
            )}
            <div className={cn("max-w-[85%] space-y-2", msg.role === "user" ? "items-end" : "items-start")}>
              <div
                className={cn(
                  "rounded-2xl px-3.5 py-2.5 text-sm",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-muted rounded-tl-sm"
                )}
              >
                {msg.content}
              </div>
              {msg.result && <ResultCard result={msg.result} />}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
              <Loader2 className="w-3.5 h-3.5 text-primary-foreground animate-spin" />
            </div>
            <div className="bg-muted rounded-2xl rounded-tl-sm px-3.5 py-2.5">
              <div className="flex gap-1 items-center h-5">
                <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:0ms]" />
                <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:150ms]" />
                <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="border-t border-border p-3">
        <form onSubmit={handleSubmit} className="flex gap-2 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your data…"
            rows={1}
            className="flex-1 resize-none bg-muted rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-1 focus:ring-ring min-h-[40px] max-h-[120px]"
            style={{ height: "auto" }}
          />
          <Button type="submit" size="icon" disabled={!input.trim() || loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </form>
        <p className="text-[10px] text-muted-foreground mt-1.5 ml-1">Enter to send · Shift+Enter for new line</p>
      </div>
    </div>
  );
}

function ResultCard({ result }: { result: QueryResult }) {
  const [showSQL, setShowSQL] = useState(false);
  const [showTable, setShowTable] = useState(true);
  const [copied, setCopied] = useState(false);

  const cols = result.results.length > 0 ? Object.keys(result.results[0]) : [];

  function copySQL() {
    navigator.clipboard.writeText(result.sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const complexityColor: Record<string, string> = {
    llm: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
    pattern: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
    simple: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  };

  return (
    <div className="rounded-xl border border-border overflow-hidden text-sm w-full max-w-2xl">
      {/* Meta */}
      <div className="px-3 py-2 bg-muted/50 flex items-center gap-2 flex-wrap">
        <span
          className={cn(
            "text-[10px] font-medium rounded-full px-2 py-0.5",
            complexityColor[result.complexity_level] ?? complexityColor.pattern
          )}
        >
          {result.complexity_level}
        </span>
        <span className="text-xs text-muted-foreground">
          {formatNumber(result.results.length)} rows · {formatMs(result.execution_time)}
        </span>
        {result.confidence > 0 && (
          <span className="text-xs text-muted-foreground">{Math.round(result.confidence * 100)}% confidence</span>
        )}
        <div className="ml-auto flex gap-1">
          <button
            onClick={() => setShowSQL((v) => !v)}
            className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-0.5 transition-colors"
          >
            SQL {showSQL ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* SQL block */}
      {showSQL && (
        <div className="relative border-b border-border">
          <pre className="sql-block p-3 overflow-x-auto text-xs bg-muted/30">{result.sql}</pre>
          <button
            onClick={copySQL}
            className="absolute top-2 right-2 p-1 rounded hover:bg-muted transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
          </button>
        </div>
      )}

      {/* Table */}
      {result.results.length > 0 && showTable && (
        <div className="overflow-x-auto max-h-64">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                {cols.map((c) => (
                  <th key={c} className="px-3 py-2 text-left font-medium text-muted-foreground whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.results.map((row, i) => (
                <tr key={i} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                  {cols.map((c) => (
                    <td key={c} className="px-3 py-1.5 whitespace-nowrap font-mono">
                      {row[c] === null || row[c] === undefined ? (
                        <span className="text-muted-foreground/50">null</span>
                      ) : (
                        String(row[c])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result.results.length === 0 && (
        <div className="px-3 py-4 text-xs text-muted-foreground text-center">No results returned.</div>
      )}
    </div>
  );
}
