import { z } from "zod";

// ============================================================================
// GREEN IELTS — 100% Free-Tier Multi-Provider LLM Router
// Priority: Gemini Free Tier (key rotation) -> OpenRouter (:free) -> Groq Llama
// ============================================================================

let geminiKeyCursor = 0;
let groqKeyCursor = 0;

function parseKeyList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k.length > 0 && !k.startsWith("your-"));
}

function getNextKey(keys: string[], isGemini: boolean): string | null {
  if (keys.length === 0) return null;
  if (isGemini) {
    const key = keys[geminiKeyCursor % keys.length]!;
    geminiKeyCursor = (geminiKeyCursor + 1) % keys.length;
    return key;
  }
  const key = keys[groqKeyCursor % keys.length]!;
  groqKeyCursor = (groqKeyCursor + 1) % keys.length;
  return key;
}

export interface LlmCallOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
  /** Optional base64-encoded audio (e.g. audio/webm) for Gemini multimodal evaluation */
  audioInline?: {
    mimeType: string;
    base64Data: string;
  };
}

export interface LlmCallResult<T> {
  data: T;
  provider: "gemini" | "openrouter" | "groq";
  model: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
}

function extractJsonBlock(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced?.[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function callGemini<T>(
  opts: LlmCallOptions<T>
): Promise<LlmCallResult<T> | null> {
  const keys = parseKeyList(process.env.GEMINI_API_KEYS);
  if (keys.length === 0) return null;

  const models = [
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemma-4-31b-it",
  ];

  for (const model of models) {
    for (let attempt = 0; attempt < Math.min(keys.length, 2); attempt++) {
      const apiKey = getNextKey(keys, true);
      if (!apiKey) break;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const parts: Record<string, unknown>[] = [
        { text: `${opts.systemPrompt}\n\n${opts.userPrompt}\n\nRespond ONLY with valid JSON.` },
      ];
      if (opts.audioInline && !model.startsWith("gemma")) {
        parts.push({
          inline_data: {
            mime_type: opts.audioInline.mimeType,
            data: opts.audioInline.base64Data,
          },
        });
      }

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(18000),
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: {
              temperature: opts.temperature ?? 0.2,
              responseMimeType: "application/json",
            },
          }),
        });

        if (res.status === 429 || res.status === 503) {
          await sleep(400 * (attempt + 1));
          continue;
        }
        if (!res.ok) continue;

        const json = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
          usageMetadata?: {
            promptTokenCount?: number;
            candidatesTokenCount?: number;
          };
        };

        const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) continue;

        const parsed = opts.schema.parse(JSON.parse(extractJsonBlock(text)));
        return {
          data: parsed,
          provider: "gemini",
          model,
          promptTokens: json.usageMetadata?.promptTokenCount ?? 0,
          completionTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
          estimatedCostUsd: 0, // Free tier
        };
      } catch {
        continue;
      }
    }
  }

  return null;
}

async function callOpenRouter<T>(
  opts: LlmCallOptions<T>
): Promise<LlmCallResult<T> | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith("your-")) return null;

  const freeModels = [
    "meta-llama/llama-3.3-70b-instruct:free",
    "google/gemma-3-27b-it:free",
  ];

  for (const model of freeModels) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
          "X-Title": "GREEN IELTS",
        },
        body: JSON.stringify({
          model,
          temperature: opts.temperature ?? 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: opts.systemPrompt },
            { role: "user", content: opts.userPrompt },
          ],
        }),
      });

      if (!res.ok) continue;
      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content) continue;

      const parsed = opts.schema.parse(JSON.parse(extractJsonBlock(content)));
      return {
        data: parsed,
        provider: "openrouter",
        model,
        promptTokens: json.usage?.prompt_tokens ?? 0,
        completionTokens: json.usage?.completion_tokens ?? 0,
        estimatedCostUsd: 0,
      };
    } catch {
      continue;
    }
  }

  return null;
}

async function callGroq<T>(
  opts: LlmCallOptions<T>
): Promise<LlmCallResult<T> | null> {
  const keys = parseKeyList(process.env.GROQ_API_KEYS);
  if (keys.length === 0) return null;

  const model = "openai/gpt-oss-120b";
  for (let attempt = 0; attempt < Math.min(keys.length, 3); attempt++) {
    const apiKey = getNextKey(keys, false);
    if (!apiKey) break;

    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: opts.temperature ?? 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: opts.systemPrompt },
            { role: "user", content: opts.userPrompt },
          ],
        }),
      });

      if (res.status === 429 || res.status === 503) {
        await sleep(400 * (attempt + 1));
        continue;
      }
      if (!res.ok) continue;

      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const content = json.choices?.[0]?.message?.content;
      if (!content) continue;

      const parsed = opts.schema.parse(JSON.parse(extractJsonBlock(content)));
      return {
        data: parsed,
        provider: "groq",
        model,
        promptTokens: json.usage?.prompt_tokens ?? 0,
        completionTokens: json.usage?.completion_tokens ?? 0,
        estimatedCostUsd: 0,
      };
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Resilient Multi-Provider Free LLM Router:
 * Tries Gemini 3.5 Flash Lite / 3.8 Flash -> Groq (openai/gpt-oss-120b, ~600ms) -> OpenRouter (:free).
 */
export async function generateStructuredJson<T>(
  opts: LlmCallOptions<T>
): Promise<LlmCallResult<T>> {
  const geminiRes = await callGemini(opts);
  if (geminiRes) return geminiRes;

  const groqRes = await callGroq(opts);
  if (groqRes) return groqRes;

  const openRouterRes = await callOpenRouter(opts);
  if (openRouterRes) return openRouterRes;

  throw new Error(
    "No free LLM provider succeeded. Configure GEMINI_API_KEYS, GROQ_API_KEYS, or OPENROUTER_API_KEY in .env.local."
  );
}
