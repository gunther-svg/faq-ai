import { z } from "zod";

export type AiProviderName = "gemini" | "openai" | "gateway" | "none";

export function detectProvider(): AiProviderName {
  const forced = process.env.AI_PROVIDER?.toLowerCase();
  if (forced === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  if (forced === "openai" && process.env.OPENAI_API_KEY) return "openai";
  if (forced === "gateway" && process.env.AI_GATEWAY_API_KEY) return "gateway";

  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.OPENAI_API_KEY) return "openai";
  if (process.env.AI_GATEWAY_API_KEY) return "gateway";
  return "none";
}

export function getProviderLabel(provider: AiProviderName = detectProvider()): string {
  switch (provider) {
    case "gemini":
      return "Google Gemini";
    case "openai":
      return "OpenAI";
    case "gateway":
      return "Vercel AI Gateway";
    default:
      return "Unconfigured";
  }
}

export function getEmbeddingModelName(provider: AiProviderName = detectProvider()): string {
  switch (provider) {
    case "gemini":
      return "gemini-embedding-001:768";
    case "openai":
      return "text-embedding-3-small:768";
    case "gateway":
      return "openai/text-embedding-3-small:768";
    default:
      return "fts-only";
  }
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super(
      "No AI provider key is configured. Set GEMINI_API_KEY, OPENAI_API_KEY, or AI_GATEWAY_API_KEY in your environment variables."
    );
    this.name = "AiNotConfiguredError";
  }
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }
  return trimmed;
}

export async function generateText(params: {
  system: string;
  prompt: string;
  temperature?: number;
}): Promise<{ text: string; provider: AiProviderName }> {
  const provider = detectProvider();
  if (provider === "none") throw new AiNotConfiguredError();

  if (provider === "gemini") {
    const apiKey = process.env.GEMINI_API_KEY!;
    const model = process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.system }] },
          contents: [{ role: "user", parts: [{ text: params.prompt }] }],
          generationConfig: {
            temperature: params.temperature ?? 0.3,
          },
        }),
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini error (${res.status}): ${errText.slice(0, 300)}`);
    }
    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("") ?? "";
    return { text, provider };
  }

  // OpenAI or Vercel AI Gateway (OpenAI-compatible)
  const isGateway = provider === "gateway";
  const baseUrl = isGateway
    ? "https://ai-gateway.vercel.sh/v1"
    : "https://api.openai.com/v1";
  const apiKey = isGateway
    ? process.env.AI_GATEWAY_API_KEY!
    : process.env.OPENAI_API_KEY!;
  const model = isGateway
    ? process.env.AI_GATEWAY_CHAT_MODEL || "google/gemini-2.5-flash"
    : process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: params.temperature ?? 0.3,
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: params.prompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${provider} error (${res.status}): ${errText.slice(0, 300)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content ?? "";
  return { text, provider };
}

export async function generateStructured<T>(params: {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
}): Promise<{ data: T; provider: AiProviderName }> {
  const provider = detectProvider();
  if (provider === "none") throw new AiNotConfiguredError();

  const strictSystem = `${params.system}\n\nIMPORTANT: Return ONLY valid JSON matching the requested schema. No markdown fences, no commentary.`;

  if (provider === "gemini") {
    const apiKey = process.env.GEMINI_API_KEY!;
    const model = process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash";
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: strictSystem }] },
          contents: [{ role: "user", parts: [{ text: params.prompt }] }],
          generationConfig: {
            temperature: params.temperature ?? 0.25,
            responseMimeType: "application/json",
          },
        }),
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini structured error (${res.status}): ${errText.slice(0, 300)}`);
    }
    const json = await res.json();
    const raw =
      json?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("") ?? "{}";
    const parsed = JSON.parse(extractJsonObject(raw));
    return { data: params.schema.parse(parsed), provider };
  }

  const isGateway = provider === "gateway";
  const baseUrl = isGateway
    ? "https://ai-gateway.vercel.sh/v1"
    : "https://api.openai.com/v1";
  const apiKey = isGateway
    ? process.env.AI_GATEWAY_API_KEY!
    : process.env.OPENAI_API_KEY!;
  const model = isGateway
    ? process.env.AI_GATEWAY_CHAT_MODEL || "google/gemini-2.5-flash"
    : process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: params.temperature ?? 0.25,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: strictSystem },
        { role: "user", content: params.prompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${provider} structured error (${res.status}): ${errText.slice(0, 300)}`);
  }
  const json = await res.json();
  const raw = json?.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(extractJsonObject(raw));
  return { data: params.schema.parse(parsed), provider };
}

export async function embedTexts(
  texts: string[]
): Promise<{ embeddings: (number[] | null)[]; model: string; provider: AiProviderName }> {
  const provider = detectProvider();
  if (provider === "none" || texts.length === 0) {
    return {
      embeddings: texts.map(() => null),
      model: "fts-only",
      provider,
    };
  }

  try {
    if (provider === "gemini") {
      const apiKey = process.env.GEMINI_API_KEY!;
      const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
      const embeddings: (number[] | null)[] = [];
      for (const text of texts) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: `models/${model}`,
              content: { parts: [{ text: text.slice(0, 8000) }] },
              outputDimensionality: 768,
            }),
          }
        );
        if (!res.ok) {
          embeddings.push(null);
          continue;
        }
        const data = await res.json();
        const values = data?.embedding?.values;
        embeddings.push(Array.isArray(values) && values.length === 768 ? values : null);
      }
      return { embeddings, model: `${model}:768`, provider };
    }

    const isGateway = provider === "gateway";
    const baseUrl = isGateway
      ? "https://ai-gateway.vercel.sh/v1"
      : "https://api.openai.com/v1";
    const apiKey = isGateway
      ? process.env.AI_GATEWAY_API_KEY!
      : process.env.OPENAI_API_KEY!;
    const model = isGateway
      ? process.env.AI_GATEWAY_EMBEDDING_MODEL || "openai/text-embedding-3-small"
      : "text-embedding-3-small";

    const res = await fetch(`${baseUrl}/embeddings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: texts.map((t) => t.slice(0, 8000)),
        dimensions: 768,
      }),
    });
    if (!res.ok) {
      return {
        embeddings: texts.map(() => null),
        model: "fts-only",
        provider,
      };
    }
    const data = await res.json();
    const vectors: (number[] | null)[] = texts.map((_, idx) => {
      const vec = data?.data?.[idx]?.embedding;
      return Array.isArray(vec) && vec.length === 768 ? vec : null;
    });
    return { embeddings: vectors, model: `${model}:768`, provider };
  } catch {
    return {
      embeddings: texts.map(() => null),
      model: "fts-only",
      provider,
    };
  }
}

export function toPgVector(vec: number[] | null | undefined): string | null {
  if (!vec || vec.length !== 768) return null;
  return `[${vec.map((n) => (Number.isFinite(n) ? n.toFixed(6) : "0")).join(",")}]`;
}
