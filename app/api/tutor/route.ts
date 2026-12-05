import { NextRequest } from "next/server";
import { runTutor, type TutorHistoryTurn } from "@/lib/gemini";
import { TUTOR_LANGUAGES, type TutorLanguage } from "@/lib/topics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Demo-grade in-memory limit. Use a shared store (e.g. Redis) for multi-instance deployments.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 20) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 2_000) {
    for (const [key, values] of hits) {
      if (!values.some((time) => now - time < 60_000)) hits.delete(key);
    }
  }
  return false;
}

function safeHistory(value: unknown): TutorHistoryTurn[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-8).flatMap((item): TutorHistoryTurn[] => {
    if (!item || typeof item !== "object") return [];
    const turn = item as { role?: unknown; content?: unknown };
    if ((turn.role !== "user" && turn.role !== "assistant") || typeof turn.content !== "string") return [];
    return [{ role: turn.role, content: turn.content.slice(0, 2_000) }];
  });
}

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || "local";
  if (limited(ip)) {
    return Response.json({ error: "Bahut zyada requests. Thoda ruko, phir try karo." }, { status: 429 });
  }

  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > 5_500_000) {
    return Response.json({ error: "Image ya request bahut badi hai. Chhoti photo try karo." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid body");
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Bad request: valid JSON bhejo." }, { status: 400 });
  }

  const imageValue = body.image && typeof body.image === "object"
    ? body.image as Record<string, unknown>
    : undefined;
  const image = imageValue &&
    typeof imageValue.data === "string" &&
    imageValue.data.length <= 4_000_000 &&
    typeof imageValue.mime === "string" &&
    /^image\/(jpeg|png|webp)$/.test(imageValue.mime)
      ? { mime: imageValue.mime, data: imageValue.data }
      : undefined;

  const transcript = (typeof body.transcript === "string" ? body.transcript : "")
    .slice(0, 1_000).trim() || (image ? "Is photo mein jo hai usse samjhao" : "");
  if (!transcript) {
    return Response.json({ error: "Kuch bolo ya likho pehle." }, { status: 400 });
  }
  if (imageValue && !image) {
    return Response.json({ error: "Photo format ya size supported nahi hai. JPEG, PNG ya WebP use karo." }, { status: 400 });
  }

  const level = body.level === "Class 8" || body.level === "Interview" ? body.level : "BTech";
  const language = (TUTOR_LANGUAGES.includes(body.language as TutorLanguage) ? body.language : "Hinglish") as TutorLanguage;
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: unknown) => {
        try { controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`)); }
        catch { /* client disconnected */ }
      };
      try {
        const data = await runTutor(
          {
            transcript,
            topic: typeof body.topic === "string" ? body.topic.slice(0, 120) : "",
            history: safeHistory(body.history),
            level,
            roastMode: body.roastMode === true,
            language,
            image,
          },
          (explanation) => send({ type: "partial", explanation })
        );
        send({ type: "done", data });
      } catch (error) {
        console.error("Tutor request failed:", error);
        send({
          type: "error",
          error: error instanceof Error && error.message.includes("GEMINI_API_KEY")
            ? "GEMINI_API_KEY missing hai. .env.local mein valid key add karke server restart karo."
            : "Gemini se jawab nahi mil paaya. API key, internet connection aur model availability check karke retry karo.",
        });
      } finally {
        try { controller.close(); } catch { /* client disconnected */ }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
