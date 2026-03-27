"use client";

import { useEffect, useRef } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function ArchitectureInfoModal({ open, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center sm:p-6"
      role="presentation"
    >
      <button
        type="button"
        className="absolute inset-0 bg-zinc-900/40 backdrop-blur-[1px]"
        aria-label="Close"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="arch-info-title"
        className="relative z-10 flex max-h-[min(90dvh,720px)] w-full max-w-lg flex-col border border-zinc-200 bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-100 px-5 py-4">
          <h2
            id="arch-info-title"
            className="text-lg font-semibold leading-snug text-zinc-900"
          >
            MYOB &amp; Algolia for support RAG
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
            aria-label="Close"
          >
            <span aria-hidden>×</span>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-zinc-700">
          <p className="mb-4 text-zinc-600">
            This demo exists to illustrate a question MYOB asked: whether their
            support content in Algolia can replace a <strong>separate vector
            database</strong> for retrieval in a RAG (retrieval-augmented
            generation) flow—e.g. for a partner spike with{" "}
            <strong>Concentrix IX Hero</strong> or a similar assistant.
          </p>

          <h3 className="mb-2 font-semibold text-zinc-900">
            The underlying question
          </h3>
          <ul className="mb-4 list-disc space-y-1 pl-5">
            <li>
              Support content lives in <strong>Contentful</strong> and is
              duplicated into <strong>Algolia</strong> for search.
            </li>
            <li>
              IX Hero (or similar) needs <strong>grounding context</strong> for
              answers—often described as &quot;vector DB + RAG&quot;.
            </li>
            <li>
              MYOB already has <strong>NeuralSearch</strong> enabled on the
              index.
            </li>
          </ul>

          <h3 className="mb-2 font-semibold text-zinc-900">
            How Algolia can cover the &quot;retrieval&quot; role
          </h3>
          <p className="mb-3">
            NeuralSearch combines keyword and semantic (vector) retrieval inside
            Algolia. Embeddings and vectors are managed by the index—you do{" "}
            <strong>not</strong> need a second vector database solely to
            &quot;host&quot; the same articles if your canonical search index is
            already NeuralSearch-enabled and populated with that content.
          </p>
          <p className="mb-4">
            Typical pattern: <strong>user question → search the Algolia index →
            take top article chunks as grounding context → pass to an LLM</strong>{" "}
            with instructions to answer only from that text. That is what this
            UI demonstrates.
          </p>

          <h3 className="mb-2 font-semibold text-zinc-900">
            Integration paths (for your workshop)
          </h3>
          <ol className="mb-4 list-decimal space-y-2 pl-5">
            <li>
              <strong>Direct retrieval</strong> — Call the Algolia Search API
              (same idea as this app), assemble context, call your model
              (OpenAI, Azure, etc.). Simplest for a prototype.
            </li>
            <li>
              <strong>MCP / Agent Studio</strong> — If your orchestration layer
              expects tools or managed agents, expose search as a tool (e.g.
              MCP server wrapping Algolia) or use vendor endpoints that match
              IX Hero&apos;s integration model. The retrieval primitive is still
              &quot;query Algolia, return text.&quot;
            </li>
          </ol>

          <h3 className="mb-2 font-semibold text-zinc-900">
            Contentful vs Algolia
          </h3>
          <p className="mb-4">
            If RAG from Contentful directly is not feasible yet, using the{" "}
            <strong>Algolia</strong> copy of support content as the retrieval
            source is a practical path—as long as the index stays in sync with
            publishing and contains the fields you need for grounding (title,
            body, URL path, etc.).
          </p>

          <p className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
            This demo is not a production IX Hero integration; validate
            connectors, auth, and rate limits with Concentrix and your Algolia
            account team before production.
          </p>
        </div>
        <div className="shrink-0 border-t border-zinc-100 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-zinc-900 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
