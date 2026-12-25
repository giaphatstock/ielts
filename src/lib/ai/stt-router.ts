// ============================================================================
// GREEN IELTS — Free Speech-to-Text Router (Groq Whisper Large v3 Turbo)
// Accepts compressed audio/webm;codecs=opus (~2MB per 10 mins)
// ============================================================================

let groqSttCursor = 0;

function getGroqKeys(): string[] {
  return (process.env.GROQ_API_KEYS ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k.length > 0 && !k.startsWith("your-"));
}

export interface TranscriptionResult {
  text: string;
  provider: "groq-whisper" | "client-fallback";
  durationSeconds?: number;
}

export async function transcribeAudioWithGroq(
  audioBlob: Blob,
  filename = "candidate-speaking.webm"
): Promise<TranscriptionResult | null> {
  const keys = getGroqKeys();
  if (keys.length === 0) return null;

  for (let attempt = 0; attempt < Math.min(keys.length, 3); attempt++) {
    const apiKey = keys[groqSttCursor % keys.length]!;
    groqSttCursor = (groqSttCursor + 1) % keys.length;

    const formData = new FormData();
    formData.append("file", audioBlob, filename);
    formData.append("model", "whisper-large-v3-turbo");
    formData.append("language", "en");
    formData.append("response_format", "verbose_json");

    try {
      const res = await fetch(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
          },
          body: formData,
        }
      );

      if (res.status === 429 || res.status === 503) continue;
      if (!res.ok) continue;

      const json = (await res.json()) as {
        text?: string;
        duration?: number;
      };
      if (json.text) {
        return {
          text: json.text.trim(),
          provider: "groq-whisper",
          durationSeconds: json.duration,
        };
      }
    } catch {
      continue;
    }
  }

  return null;
}
