"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import { ArchitectureInfoModal } from "@/components/architecture-info-modal";
import { AssistantMarkdown } from "@/components/assistant-markdown";
import type { SupportSourceHit } from "@/lib/types";

const SUGGESTION_POOL = [
  "How do I reconcile my bank feed in MYOB Business?",
  "Where do I find GST and BAS reporting in MYOB?",
  "How do I invite a user or accountant to my MYOB file?",
  "What is the difference between an online company file and AccountRight desktop?",
  "How do I set up payroll and pay employees?",
  "How do I back up or restore my company file?",
  "How do I connect my bank account to MYOB?",
  "Where can I change invoice branding and templates?",
  "How do I fix a locked or out-of-balance transaction?",
  "How do I upgrade or change my MYOB subscription?",
  "How do I enter opening balances for a new file?",
  "How do I match or split bank transactions?",
  "Where do I manage tax codes and chart of accounts?",
  "How do I use multi-currency in MYOB?",
  "How do I close a financial year?",
] as const;

function pickRandomSuggestions(count: number): string[] {
  const pool = [...SUGGESTION_POOL];
  const n = Math.min(count, pool.length);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]!);
  }
  return out;
}

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  hits?: SupportSourceHit[];
  error?: string;
};

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [infoOpen, setInfoOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSuggestions(pickRandomSuggestions(4));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingId]);

  const consumeChatStream = useCallback(
    async (assistantId: string, res: Response) => {
      const reader = res.body?.getReader();
      if (!reader) {
        setMessages((m) =>
          m.map((x) =>
            x.id === assistantId
              ? { ...x, error: "No response body", hits: [] }
              : x,
          ),
        );
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";
      let phase: "line1" | "line2" | "body" = "line1";

      while (true) {
        const { done, value } = await reader.read();
        if (value) {
          buffer += decoder.decode(value, { stream: true });
        }

        while (phase === "line1") {
          const nl = buffer.indexOf("\n");
          if (nl === -1) break;
          buffer = buffer.slice(nl + 1);
          phase = "line2";
        }

        while (phase === "line2") {
          const nl = buffer.indexOf("\n");
          if (nl === -1) break;
          const line = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 1);
          const obj = JSON.parse(line) as {
            hits?: SupportSourceHit[];
            error?: string;
          };
          if (typeof obj.error === "string") {
            setMessages((m) =>
              m.map((x) =>
                x.id === assistantId
                  ? {
                      ...x,
                      error: obj.error,
                      hits: obj.hits ?? [],
                    }
                  : x,
              ),
            );
            return;
          }
          setMessages((m) =>
            m.map((x) =>
              x.id === assistantId ? { ...x, hits: obj.hits ?? [] } : x,
            ),
          );
          phase = "body";
        }

        if (phase === "body" && buffer.length > 0) {
          const chunk = buffer;
          buffer = "";
          setMessages((m) =>
            m.map((x) =>
              x.id === assistantId
                ? { ...x, content: x.content + chunk }
                : x,
            ),
          );
        }

        if (done) break;
      }
    },
    [],
  );

  const sendQuery = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busy) return;

    setInput("");

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };
    setMessages((m) => [...m, userMsg]);

    const assistantId = crypto.randomUUID();
    setMessages((m) => [
      ...m,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        hits: undefined,
      },
    ]);

    setBusy(true);
    setStreamingId(assistantId);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: text }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const msg =
          typeof errBody.error === "string"
            ? errBody.error
            : `Request failed (${res.status})`;
        setMessages((m) =>
          m.map((x) =>
            x.id === assistantId ? { ...x, error: msg, hits: [] } : x,
          ),
        );
        return;
      }

      await consumeChatStream(assistantId, res);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Network error";
      setMessages((m) =>
        m.map((x) =>
          x.id === assistantId ? { ...x, error: msg, hits: x.hits ?? [] } : x,
        ),
      );
    } finally {
      setBusy(false);
      setStreamingId(null);
    }
  }, [busy, consumeChatStream]);

  const sendMessage = useCallback(() => {
    void sendQuery(input);
  }, [input, sendQuery]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const shuffleSuggestions = useCallback(() => {
    setSuggestions(pickRandomSuggestions(4));
  }, []);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-zinc-50 text-zinc-900">
      <div className="pointer-events-none absolute right-4 top-4 z-10">
        <span className="pointer-events-auto rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm">
          Retrieval: Algolia NeuralSearch
        </span>
      </div>

      <div className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-4 pt-14">
        <header className="mb-6 shrink-0">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
            <div className="flex shrink-0 items-center rounded-xl bg-white p-3 shadow-sm ring-1 ring-zinc-200/80 sm:items-start sm:py-3 sm:pl-3 sm:pr-4">
              <Image
                src="/images/myob_logo.png"
                alt="MYOB"
                width={160}
                height={48}
                className="h-10 w-auto max-w-[min(200px,42vw)] object-contain object-left"
                priority
              />
            </div>
            <div className="min-w-0 flex-1 border-t border-zinc-200 pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
                MYOB support assistant
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                Answers use retrieved help articles (RAG demo).
              </p>
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="mt-3 text-left text-sm font-medium text-blue-600 underline decoration-blue-600/30 underline-offset-2 hover:decoration-blue-600"
              >
                How this architecture supports MYOB &amp; Algolia RAG (IX Hero)
              </button>
            </div>
          </div>
        </header>

        <div
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-y-contain scroll-smooth pb-[calc(15rem+env(safe-area-inset-bottom,0px))] scroll-pb-[calc(15rem+env(safe-area-inset-bottom,0px))]"
        >
          {messages.length === 0 && (
            <p className="text-sm text-zinc-500">
              Ask a question about MYOB products. Responses are grounded in
              support content from search.
            </p>
          )}

          {messages.map((msg) => {
            const isAssistant = msg.role === "assistant";
            const retrieving =
              isAssistant &&
              msg.hits === undefined &&
              !msg.error &&
              streamingId === msg.id;
            const typing =
              isAssistant &&
              streamingId === msg.id &&
              msg.hits !== undefined &&
              msg.content === "" &&
              !msg.error;

            return (
              <div
                key={msg.id}
                className={
                  msg.role === "user"
                    ? "flex justify-end"
                    : "flex flex-col gap-2"
                }
              >
                {msg.role === "user" ? (
                  <div className="max-w-[85%] rounded-2xl bg-zinc-900 px-4 py-2.5 text-sm text-white">
                    {msg.content}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-800 shadow-sm">
                    {msg.error ? (
                      <p className="text-red-600">{msg.error}</p>
                    ) : (
                      <>
                        {retrieving && (
                          <div className="space-y-2" aria-busy="true">
                            <div className="flex gap-2">
                              <div className="h-3 w-full animate-pulse rounded bg-zinc-200" />
                              <div className="h-3 w-2/3 animate-pulse rounded bg-zinc-200" />
                            </div>
                            <div className="h-3 w-5/6 animate-pulse rounded bg-zinc-100" />
                            <p className="text-xs text-zinc-400">
                              Searching support articles…
                            </p>
                          </div>
                        )}
                        {typing && (
                          <div className="flex items-center gap-1.5 text-zinc-400">
                            <span className="inline-flex gap-0.5">
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
                              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-zinc-400" />
                            </span>
                            <span className="text-xs">Generating answer…</span>
                          </div>
                        )}
                        {msg.content ? (
                          <AssistantMarkdown markdown={msg.content} />
                        ) : null}
                        {msg.hits && msg.hits.length > 0 && msg.content ? (
                          <details className="mt-4 border-t border-zinc-100 pt-3">
                            <summary className="cursor-pointer text-xs font-medium text-zinc-500 hover:text-zinc-700">
                              Sources
                            </summary>
                            <ul className="mt-2 space-y-2">
                              {msg.hits.map((h) => (
                                <li key={h.objectID ?? `${h.path}-${h.pageTitle}`}>
                                  <a
                                    href={`https://www.myob.com${h.path}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-medium text-blue-600 underline-offset-2 hover:underline"
                                  >
                                    {h.pageTitle || "Untitled"}
                                  </a>
                                  <span className="block text-xs text-zinc-500">
                                    {h.path}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}
                        {msg.hits &&
                          msg.hits.length === 0 &&
                          msg.content &&
                          !retrieving ? (
                          <p className="mt-2 text-xs text-zinc-500">
                            No articles matched this query.
                          </p>
                        ) : null}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div
            ref={bottomRef}
            className="min-h-40 shrink-0"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 border-t border-zinc-200 bg-zinc-50/95 backdrop-blur">
        <div className="mx-auto max-w-2xl px-4 pt-3">
          <div className="flex flex-wrap items-start gap-2">
            <span className="sr-only">Suggested questions</span>
            {suggestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => void sendQuery(q)}
                className="max-w-full rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-left text-xs leading-snug text-zinc-700 shadow-sm transition-colors hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {q}
              </button>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={shuffleSuggestions}
              className="shrink-0 rounded-full border border-dashed border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-zinc-400 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
              title="Show different suggestions"
            >
              Shuffle
            </button>
          </div>
        </div>
        <form
          onSubmit={onSubmit}
          className="mx-auto flex max-w-2xl gap-2 px-4 pb-4 pt-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a support question…"
            className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm outline-none ring-zinc-400 placeholder:text-zinc-400 focus:border-zinc-300 focus:ring-2"
            disabled={busy}
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="shrink-0 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-40"
          >
            Send
          </button>
        </form>
      </div>

      <ArchitectureInfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
    </div>
  );
}
