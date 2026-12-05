import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

// Gemini TTS returns raw PCM (24kHz, mono, 16-bit); wrap it in a WAV header.
function pcmToWav(pcm: Buffer, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "GEMINI_API_KEY is not configured" }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const text = body && typeof body === "object" && "text" in body
    ? (body as { text?: unknown }).text
    : undefined;
  if (typeof text !== "string" || !text.trim()) {
    return NextResponse.json({ error: "text missing" }, { status: 400 });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts"}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Say in a warm, friendly Indian Hinglish tone: ${text.trim().slice(0, 1500)}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
          },
        }),
        signal: AbortSignal.timeout(30_000),
      }
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("Gemini TTS error:", response.status, detail.slice(0, 500));
      return NextResponse.json({ error: "Text-to-speech is temporarily unavailable" }, { status: 502 });
    }

    const result = await response.json();
    const audioData = result.candidates?.[0]?.content?.parts?.find(
      (part: { inlineData?: { data?: string } }) => part.inlineData?.data
    )?.inlineData?.data;
    if (typeof audioData !== "string") {
      return NextResponse.json({ error: "No audio returned by speech service" }, { status: 502 });
    }

    return new NextResponse(pcmToWav(Buffer.from(audioData, "base64")), {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Gemini TTS request failed:", error);
    return NextResponse.json({ error: "Text-to-speech request failed" }, { status: 502 });
  }
}
