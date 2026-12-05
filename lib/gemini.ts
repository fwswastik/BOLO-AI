import { GoogleGenAI, Type } from "@google/genai";
import { BASE_SYSTEM_PROMPT, levelPrompt, languagePrompt, ROAST_PROMPT } from "./prompts";
import type { TutorLevel, TutorLanguage } from "./topics";

export type TutorHistoryTurn = { role: "user" | "assistant"; content: string };
export type TutorQuiz = { question: string; options: string[]; answerIndex: number; explanation: string };
export type TutorResult = { explanation: string; mermaid: string; followups: string[]; quiz?: TutorQuiz; score?: number; verdict?: string };
export type TutorImage = { mime: string; data: string };

const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    explanation: { type: Type.STRING },
    scene: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        nodes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING }, label: { type: Type.STRING }, emoji: { type: Type.STRING },
              col: { type: Type.INTEGER }, row: { type: Type.INTEGER },
            },
            required: ["id", "label", "emoji", "col", "row"],
          },
        },
        edges: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: { from: { type: Type.STRING }, to: { type: Type.STRING }, label: { type: Type.STRING } },
            required: ["from", "to"],
          },
        },
      },
      required: ["title", "nodes", "edges"],
    },
    followups: { type: Type.ARRAY, items: { type: Type.STRING } },
    score: { type: Type.INTEGER, nullable: true },
    verdict: { type: Type.STRING, nullable: true },
    quiz: {
      type: Type.OBJECT,
      nullable: true,
      properties: {
        question: { type: Type.STRING },
        options: { type: Type.ARRAY, items: { type: Type.STRING } },
        answerIndex: { type: Type.INTEGER },
        explanation: { type: Type.STRING },
      },
      required: ["question", "options", "answerIndex", "explanation"],
    },
  },
  required: ["explanation", "scene", "followups"],
};

// Pull the (possibly unfinished) "explanation" string out of the streaming JSON so we can show it word by word.
export function extractPartialExplanation(acc: string): string | null {
  const m = acc.match(/"explanation"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!m) return null;
  try {
    return JSON.parse('"' + m[1].replace(/\\$/, "") + '"');
  } catch {
    return m[1];
  }
}

export async function runTutor(
  p: { transcript: string; topic: string; history: TutorHistoryTurn[]; level: TutorLevel; roastMode: boolean; language: TutorLanguage; image?: TutorImage },
  onPartial: (explanation: string) => void
): Promise<TutorResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY missing hai. .env.local mein daalo.");
  const ai = new GoogleGenAI({ apiKey });

  const contents = [
    ...p.history.slice(-6).map((h) => ({ role: h.role === "assistant" ? "model" : "user", parts: [{ text: h.content }] })),
    { role: "user", parts: [{ text: `Topic hint (only if relevant): ${p.topic}\nStudent: ${p.transcript}` }, ...(p.image ? [{ inlineData: { mimeType: p.image.mime, data: p.image.data } }] : [])] },
  ];
  const system = [BASE_SYSTEM_PROMPT, levelPrompt(p.level), languagePrompt(p.language), p.image ? "The student attached a photo (notes/textbook/diagram). Explain what it shows and answer their question about it." : "", p.roastMode ? ROAST_PROMPT : ""].filter(Boolean).join("\n\n");

  const stream = await ai.models.generateContentStream({
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    contents,
    config: { systemInstruction: system, responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.8 },
  });

  let acc = "";
  let last = "";
  for await (const chunk of stream) {
    acc += chunk.text ?? "";
    const part = extractPartialExplanation(acc);
    if (part && part !== last) { last = part; onPartial(part); }
  }

  let j: any;
  try {
    j = JSON.parse(acc);
  } catch {
    throw new Error("Gemini ne valid response nahi diya. Please retry karo.");
  }
  const nodes = Array.isArray(j.scene?.nodes) ? j.scene.nodes : [];
  return {
    explanation: String(j.explanation ?? ""),
    mermaid: nodes.length ? JSON.stringify(j.scene) : "",
    followups: Array.isArray(j.followups) ? j.followups.slice(0, 3).map(String) : [],
    quiz: j.quiz && Array.isArray(j.quiz.options) && j.quiz.options.length >= 2
      ? {
          question: String(j.quiz.question ?? "").slice(0, 500),
          options: j.quiz.options.slice(0, 4).map((option: unknown) => String(option).slice(0, 250)),
          answerIndex: Math.max(0, Math.min(j.quiz.options.length - 1, Number(j.quiz.answerIndex) || 0)),
          explanation: String(j.quiz.explanation ?? "").slice(0, 1_000),
        }
      : undefined,
    score: p.roastMode && typeof j.score === "number" ? Math.max(0, Math.min(10, Math.round(j.score))) : undefined,
    verdict: p.roastMode && j.verdict ? String(j.verdict).slice(0, 200) : undefined,
  };
}
