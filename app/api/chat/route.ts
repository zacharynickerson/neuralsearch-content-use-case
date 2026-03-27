import { algoliasearch } from "algoliasearch";
import OpenAI from "openai";
import { NextResponse } from "next/server";

import type { SupportSourceHit } from "@/lib/types";

const SYSTEM_PROMPT = `You are a helpful MYOB support assistant. Use only the support articles provided in the user message—do not invent facts or use outside knowledge.

How to answer:
- These articles were retrieved as relevant to the user's question. Read all of them. If any passage helps answer the question (fully or partly), explain that content in your own words.
- If articles cover related topics (e.g. subscriptions, billing, product accounts, online files) but not the exact workflow asked about, say what the articles *do* cover and how it relates, then note what is not spelled out—do **not** say "the articles do not contain information" when there is related or partial information in the text.
- Reserve a clear "not covered in these articles" only when none of the provided text is materially relevant to the question.
- Be concise. Where relevant, mention product context (e.g. MYOB Business vs Practice, online vs desktop).`;

function buildContext(hits: SupportSourceHit[]): string {
  if (hits.length === 0) {
    return "(No matching support articles were retrieved for this query.)";
  }
  return hits
    .map(
      (h) =>
        `--- Article: ${h.pageTitle} ---\nSection: ${h.sectionTitle}\n${h.content}`,
    )
    .join("\n\n");
}

export async function POST(req: Request) {
  let body: { query?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (!query) {
    return NextResponse.json({ error: "Missing query" }, { status: 400 });
  }

  const appId = process.env.ALGOLIA_APP_ID;
  const apiKey = process.env.ALGOLIA_API_KEY;
  const indexName = process.env.ALGOLIA_INDEX_NAME;
  // Prefer RAG_OPENAI_API_KEY: Next.js never overrides vars already set in the shell,
  // so a stale OPENAI_API_KEY in the environment can mask .env.local — a project-specific
  // name avoids that. Falls back to OPENAI_API_KEY.
  const openaiKey =
    process.env.RAG_OPENAI_API_KEY?.trim() ??
    process.env.OPENAI_API_KEY?.trim();

  if (!appId || !apiKey || !indexName) {
    return NextResponse.json(
      { error: "Algolia environment variables are not configured" },
      { status: 500 },
    );
  }
  if (!openaiKey) {
    return NextResponse.json(
      {
        error:
          "Set RAG_OPENAI_API_KEY or OPENAI_API_KEY in .env.local (see https://platform.openai.com/account/api-keys) and restart the dev server.",
      },
      { status: 500 },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const sendLine = (obj: unknown) => {
        controller.enqueue(
          encoder.encode(`${JSON.stringify(obj)}\n`),
        );
      };

      try {
        sendLine({ status: "searching" });

        let hits: SupportSourceHit[];

        try {
          const client = algoliasearch(appId, apiKey);
          const searchResult =
            await client.searchSingleIndex<SupportSourceHit>({
              indexName,
              searchParams: {
                query,
                hitsPerPage: 5,
                attributesToRetrieve: [
                  "pageTitle",
                  "sectionTitle",
                  "content",
                  "path",
                  "categories",
                  "products",
                ],
              },
            });

          hits = (searchResult.hits ?? []).map((h) => ({
            objectID: h.objectID,
            pageTitle: h.pageTitle ?? "",
            sectionTitle: h.sectionTitle ?? "",
            content: h.content ?? "",
            path: h.path ?? "",
            categories: h.categories,
            products: h.products,
          }));
        } catch (searchErr) {
          const message =
            searchErr instanceof Error
              ? searchErr.message
              : "Algolia search failed";
          sendLine({ hits: [] as SupportSourceHit[], error: message });
          return;
        }

        sendLine({ hits });

        const context = buildContext(hits);
        const openai = new OpenAI({ apiKey: openaiKey });
        try {
          const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            stream: true,
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              {
                role: "user",
                content: `Below are support articles retrieved for this question. Answer using this material.\n\n${context}\n\n---\n\nUser question: ${query}`,
              },
            ],
          });

          for await (const part of completion) {
            const text = part.choices[0]?.delta?.content ?? "";
            if (text) {
              controller.enqueue(encoder.encode(text));
            }
          }
        } catch (llmErr) {
          const message =
            llmErr instanceof Error ? llmErr.message : "OpenAI request failed";
          controller.enqueue(
            encoder.encode(`\n\n[Unable to complete answer: ${message}]`),
          );
        }
      } finally {
        controller.close();
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
