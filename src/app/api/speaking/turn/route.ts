import { NextResponse } from "next/server";
import { z } from "zod";
import { generateStructuredJson } from "@/lib/ai/llm-router";
import { ExaminerTurnOutputSchema } from "@/lib/ai/rubric-schemas";

const TurnRequestSchema = z.object({
  part: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  candidate_text: z.string().default(""),
  next_scripted_question: z.string(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = TurnRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid turn payload" }, { status: 400 });
    }

    const { part, candidate_text, next_scripted_question } = parsed.data;

    // Fast zero-key fallback if no LLM API keys are set yet
    const hasAnyKey = Boolean(
      process.env.GEMINI_API_KEYS ||
        process.env.OPENROUTER_API_KEY ||
        process.env.GROQ_API_KEYS
    );

    if (!hasAnyKey) {
      return NextResponse.json({
        ok: true,
        examiner_reply: `Thank you for sharing that. ${next_scripted_question}`,
        is_follow_up: false,
      });
    }

    try {
      const llm = await generateStructuredJson({
        systemPrompt:
          "You are a polite, professional British IELTS Speaking Examiner. Keep responses concise (1–2 sentences): briefly acknowledge the candidate's previous answer naturally, then smoothly ask the provided next question. Return JSON: { \"examiner_reply\": string, \"is_follow_up\": boolean }",
        userPrompt: `Current Part: ${part}\nCandidate just said: "${candidate_text}"\nNext question to ask: "${next_scripted_question}"`,
        schema: ExaminerTurnOutputSchema,
        temperature: 0.4,
      });
      return NextResponse.json({ ok: true, ...llm.data });
    } catch {
      return NextResponse.json({
        ok: true,
        examiner_reply: `I see, thank you. ${next_scripted_question}`,
        is_follow_up: false,
      });
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Turn failed" },
      { status: 500 }
    );
  }
}
