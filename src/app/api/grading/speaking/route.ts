import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadSeedExamBySlug } from "@/lib/ielts/seed-loader";
import { generateStructuredJson } from "@/lib/ai/llm-router";
import { transcribeAudioWithGroq } from "@/lib/ai/stt-router";
import { SpeakingGradingOutputSchema } from "@/lib/ai/rubric-schemas";
import { roundIeltsBand } from "@/lib/ielts/grader";
import type { ConsumeQuotaRpcResult } from "@/types/database";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const attemptId = String(formData.get("attempt_id") ?? "local-speaking");
    const examSlug = String(formData.get("exam_slug") ?? "academic-mock-01");
    let transcript = String(formData.get("transcript") ?? "").trim();
    const audioFile = formData.get("audio") as File | null;

    let userId: string | null = null;
    const hasSupabase =
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

    if (hasSupabase) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        userId = user.id;
        const admin = createAdminClient();
        const { data: quotaRes } = await admin.rpc("rpc_consume_ai_quota", {
          p_user_id: user.id,
          p_skill: "speaking",
        });
        const quota = quotaRes as ConsumeQuotaRpcResult | null;
        if (quota && !quota.allowed) {
          return NextResponse.json(
            {
              error:
                "Bạn đã hết lượt thi & chấm Full Speaking AI. Vui lòng nâng cấp gói hoặc nạp Ví.",
              code: "INSUFFICIENT_QUOTA",
            },
            { status: 402 }
          );
        }
      }
    }

    let audioInline: { mimeType: string; base64Data: string } | undefined;
    let audioSeconds = 0;

    if (audioFile && audioFile.size > 0) {
      const arrayBuf = await audioFile.arrayBuffer();
      audioInline = {
        mimeType: audioFile.type || "audio/webm",
        base64Data: Buffer.from(arrayBuf).toString("base64"),
      };

      // Free Groq Whisper transcription to guarantee high-accuracy transcript
      const stt = await transcribeAudioWithGroq(audioFile, audioFile.name);
      if (stt?.text) {
        transcript = stt.text;
        audioSeconds = Math.round(stt.durationSeconds ?? 0);
      }
    }

    if (!transcript && !audioInline) {
      return NextResponse.json(
        { error: "Không có dữ liệu âm thanh hoặc bản ghi lời nói để chấm." },
        { status: 400 }
      );
    }

    const seedExam = loadSeedExamBySlug(examSlug);
    const speakingCtx = seedExam?.speaking;

    const systemPrompt = `You are a certified Senior IELTS Speaking Examiner.
Analyze BOTH the candidate's audio (if attached — evaluating pronunciation clarity, word stress, intonation, pauses, hesitations) AND the full transcript against the 4 official IELTS Speaking criteria:
1. Fluency and Coherence
2. Lexical Resource
3. Grammatical Range and Accuracy
4. Pronunciation

Return STRICT JSON matching:
{
  "fluency_and_coherence": number (0-9 in 0.5 steps),
  "lexical_resource": number,
  "grammatical_range_and_accuracy": number,
  "pronunciation": number,
  "overall_speaking_band": number,
  "acoustic_feedback_vi": "Detailed acoustic, pacing & pronunciation feedback in Vietnamese",
  "acoustic_feedback_en": "Detailed acoustic & pronunciation feedback in English",
  "strengths_vi": ["strength 1", "strength 2"],
  "improvements_vi": ["actionable improvement 1", "improvement 2"],
  "annotated_issues": [
    { "word": "word or phrase", "ipa_target": "/.../", "issue_type": "pronunciation"|"repetition"|"grammar"|"vocabulary", "suggestion": "better version", "explanation_vi": "Vietnamese explanation" }
  ],
  "upgraded_sample_response": "Band 8.0+ natural spoken version preserving candidate ideas"
}`;

    const userPrompt = `
=== EXAM SPEAKING PROMPT TREE ===
Part 1 Topic: ${speakingCtx?.part1.topic ?? "General"}
Part 2 Cue Card: ${speakingCtx?.part2.cue_card_prompt ?? "General"}
Part 3 Topic: ${speakingCtx?.part3.topic ?? "General"}
Target Vocabulary: ${JSON.stringify(speakingCtx?.grading_context.target_vocabulary ?? [])}
Rubric Anchors: ${speakingCtx?.grading_context.rubric_anchors ?? ""}

=== CANDIDATE TRANSCRIPT ===
${transcript || "(Evaluate directly from attached audio)"}
`;

    const llmResult = await generateStructuredJson({
      systemPrompt,
      userPrompt,
      schema: SpeakingGradingOutputSchema,
      temperature: 0.25,
      audioInline,
    });

    const result = llmResult.data;
    result.overall_speaking_band = roundIeltsBand(
      (result.fluency_and_coherence +
        result.lexical_resource +
        result.grammatical_range_and_accuracy +
        result.pronunciation) /
        4
    );

    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        attemptId
      );
    if (hasSupabase && userId && isUuid) {
      const admin = createAdminClient();
      await admin.from("ai_grading_jobs").insert({
        attempt_id: attemptId,
        user_id: userId,
        skill: "speaking",
        status: "completed",
        provider_used: llmResult.provider,
        model_used: llmResult.model,
        prompt_tokens: llmResult.promptTokens,
        completion_tokens: llmResult.completionTokens,
        audio_seconds: audioSeconds,
        estimated_cost_usd: 0,
        result_json: result,
        completed_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      ok: true,
      transcript,
      provider: llmResult.provider,
      model: llmResult.model,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "AI Speaking grading failed",
      },
      { status: 500 }
    );
  }
}
