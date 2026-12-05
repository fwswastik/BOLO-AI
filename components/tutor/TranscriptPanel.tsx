"use client";

import React, { useMemo, useRef, useState } from "react";
import { Mic, Square, Send, Volume2, VolumeX, Camera, Share2, Radio } from "lucide-react";
import { TUTOR_LEVELS, TUTOR_LANGUAGES, type BoloTopic, type TutorLevel, type TutorLanguage } from "@/lib/topics";
import type { TutorQuiz } from "@/lib/gemini";
import type { Progress } from "@/lib/progress";
import { splitSentences } from "@/lib/speech";
import type { TutorStatus } from "../hero/DeviceScreen";

type Img = { mime: string; data: string };
type Props = {
  activeTopic: BoloTopic; status: TutorStatus; speechSupported: boolean;
  micError: string | null; apiError: string | null;
  interimTranscript: string; userTranscript: string; explanation: string; spokenSentenceIndex: number;
  followups: string[]; quiz?: TutorQuiz; level: TutorLevel; roastMode: boolean; muted: boolean; soundTicks: boolean;
  language: TutorLanguage; liveMode: boolean; roast: { score: number; verdict: string } | null; progress: Progress; weak: string[];
  onChangeLevel: (l: TutorLevel) => void; onChangeLanguage: (l: TutorLanguage) => void; onToggleLive: () => void;
  onToggleRoast: () => void; onToggleMute: () => void; onToggleSoundTicks: () => void;
  onStartVoice: () => void; onStopVoice: () => void; onSubmitText: (t: string) => void;
  onSubmitImage: (img: Img, text: string) => void; onShare: () => Promise<boolean>; onQuizAnswer: (correct: boolean) => void;
  onReset: () => void; onRetryLast: () => void; onUseOfflineSample: () => void;
};

// Downscale the photo in the browser so the request stays small.
async function fileToImage(file: File): Promise<Img> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return { mime: "image/jpeg", data: c.toDataURL("image/jpeg", 0.82).split(",")[1] };
}

const QuizBlock: React.FC<{ quiz: TutorQuiz; onAnswer: (ok: boolean) => void }> = ({ quiz, onAnswer }) => {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className="border-[3px] border-black p-3 bg-[#F5F0E6] space-y-2">
      <p className="font-bold">{quiz.question}</p>
      {quiz.options.map((o, i) => {
        const done = picked !== null;
        const bg = !done ? "bg-white" : i === quiz.answerIndex ? "bg-[#B6FF3B]" : i === picked ? "bg-[#FF3D8B] text-white" : "bg-white";
        return (
          <button key={i} type="button" disabled={done} onClick={() => { setPicked(i); onAnswer(i === quiz.answerIndex); }}
            className={`brutal-btn block w-full text-left px-3 py-2 ${bg}`}>{o}</button>
        );
      })}
      {picked !== null && <p className="text-sm font-bold">{picked === quiz.answerIndex ? "Sahi! +10 XP. " : "Galat. Is topic ko revise karenge. "}{quiz.explanation}</p>}
    </div>
  );
};

export const TranscriptPanel: React.FC<Props> = (p) => {
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const listening = p.status === "listening";
  const sentences = useMemo(() => splitSentences(p.explanation), [p.explanation]);
  const chip = "brutal-btn px-3 py-1 font-mono-label text-xs font-bold";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    p.onSubmitText(text);
    setText("");
  };
  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try { p.onSubmitImage(await fileToImage(f), text.trim()); setText(""); } catch { /* unreadable image */ }
  };
  const share = async () => { if (await p.onShare()) { setCopied(true); window.setTimeout(() => setCopied(false), 2200); } };
  const roastColor = p.roast ? (p.roast.score >= 8 ? "#B6FF3B" : p.roast.score >= 5 ? "#FFE600" : "#FF3D8B") : "#FFE600";

  return (
    <div className="brutal-card bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono-label text-xs font-bold bg-black text-[#FFE600] px-2 py-1">TUTOR</span>
        <span className="font-mono-label text-xs font-bold px-2 py-1 bg-[#7C3AED] text-white">{p.status.toUpperCase()}</span>
        <span className="font-mono-label text-xs font-bold">TOPIC: {p.activeTopic.title}</span>
        <span className="ml-auto flex gap-2 font-mono-label text-xs font-bold">
          <span className="border-[3px] border-black bg-[#B6FF3B] px-2 py-1" title="XP">⚡ {p.progress.xp} XP</span>
          <span className="border-[3px] border-black bg-[#FF3D8B] text-white px-2 py-1" title="Streak">🔥 {p.progress.streak} din</span>
        </span>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Settings">
        {TUTOR_LEVELS.map((l) => (
          <button key={l} type="button" onClick={() => p.onChangeLevel(l)} aria-pressed={p.level === l} className={`${chip} ${p.level === l ? "bg-[#00E5FF]" : "bg-white"}`}>{l}</button>
        ))}
        <select value={p.language} onChange={(e) => p.onChangeLanguage(e.target.value as TutorLanguage)} aria-label="Bhasha" className={`${chip} bg-white`}>
          {TUTOR_LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <button type="button" onClick={p.onToggleRoast} aria-pressed={p.roastMode} className={`${chip} ${p.roastMode ? "bg-[#FF3D8B] text-white" : "bg-white"}`}>🔥 ROAST MY UNDERSTANDING</button>
        <button type="button" onClick={p.onToggleLive} aria-pressed={p.liveMode} disabled={p.muted} title={p.muted ? "Voice ON karo" : "Jawab ke baad mic khud on hoga"}
          className={`${chip} flex items-center gap-1 ${p.liveMode ? "bg-[#B6FF3B]" : "bg-white"} disabled:opacity-40`}><Radio className="w-4 h-4" />LIVE BAATCHEET</button>
        <button type="button" onClick={p.onToggleMute} aria-pressed={p.muted} className={`${chip} bg-[#FFE600] flex items-center gap-1`}>
          {p.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}{p.muted ? "VOICE OFF" : "VOICE ON"}
        </button>
        <button type="button" onClick={p.onToggleSoundTicks} aria-pressed={p.soundTicks} className={`${chip} bg-white`}>{p.soundTicks ? "TICKS ON" : "TICKS OFF"}</button>
      </div>

      <button type="button" data-cursor-label="BOLO" onClick={listening ? p.onStopVoice : p.onStartVoice}
        className={`brutal-btn w-full py-3 font-display text-xl sm:text-2xl uppercase flex items-center justify-center gap-2 ${listening ? "bg-[#B6FF3B]" : "bg-[#FF3D8B] text-white"}`}>
        {listening ? <Square className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
        {listening ? "Sun raha hoon... (stop)" : p.roastMode ? "BOLO: SAMJHAO, MAIN ROAST KARUNGA" : "BOLO"}
      </button>

      {!p.speechSupported && <p className="font-mono-label text-xs font-bold bg-[#FFE600] border-[3px] border-black p-2">Mic ke liye Chrome use karo. Neeche type karke poochh sakte ho.</p>}
      {p.micError && <p role="alert" className="font-mono-label text-xs font-bold bg-[#FFE600] border-[3px] border-black p-2 -rotate-1">{p.micError}</p>}
      {p.apiError && (
        <div role="alert" className="border-[3px] border-black bg-[#FF3D8B] text-white p-3 -rotate-1 space-y-2">
          <p className="font-mono-label text-xs font-bold">{p.apiError}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={p.onRetryLast} className={`${chip} bg-white text-black`}>RETRY</button>
            <button type="button" onClick={p.onUseOfflineSample} className={`${chip} bg-[#FFE600] text-black`}>OFFLINE SAMPLE</button>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} className="brutal-input" aria-label="Apna sawaal likho"
          placeholder={p.roastMode ? "Apni samajh likho, main grade karunga" : `ya type karo: ${p.activeTopic.sampleQuestion}`} />
        <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
        <button type="button" onClick={() => fileRef.current?.click()} className="brutal-btn bg-[#00E5FF] px-3" aria-label="Photo se poochho" title="Notes ya textbook ki photo bhejo"><Camera className="w-5 h-5" /></button>
        <button type="submit" className="brutal-btn bg-[#FFE600] px-4 font-bold" aria-label="Bhejo"><Send className="w-5 h-5" /></button>
      </form>

      {p.weak.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-label text-xs font-bold">REVISE KARO:</span>
          {p.weak.map((w) => (
            <button key={w} type="button" onClick={() => p.onSubmitText(`Mujhe "${w}" dobara aur simple tareeke se samjhao`)} className={`${chip} bg-[#B49CFF]`}>{w.slice(0, 28)}</button>
          ))}
        </div>
      )}

      {(p.interimTranscript || p.userTranscript) && (
        <p className="font-mono-label text-sm bg-[#041920] text-[#7ff] p-3 border-[3px] border-black">
          &gt; {p.status === "listening" ? p.interimTranscript : p.userTranscript}
        </p>
      )}

      {p.status === "thinking" && !p.explanation && (
        <div className="space-y-2 animate-pulse" aria-label="Soch raha hoon">
          {[100, 85, 60].map((w) => <div key={w} className="h-4 bg-black/20" style={{ width: w + "%" }} />)}
        </div>
      )}

      {p.roast && (
        <div className="border-4 border-black p-4 shadow-[6px_6px_0_#000] -rotate-1 flex items-center gap-4" style={{ background: roastColor }} aria-label="Roast report card">
          <div className="font-display text-6xl leading-none">{p.roast.score}<span className="text-2xl">/10</span></div>
          <div><div className="font-mono-label text-xs font-bold">REPORT CARD</div><div className="font-bold">{p.roast.verdict}</div></div>
        </div>
      )}

      {p.explanation && (
        <p className="text-base sm:text-lg leading-relaxed" aria-live="polite">
          {sentences.map((s, i) => <span key={i} className={i === p.spokenSentenceIndex ? "bg-[#FFE600]" : ""}>{s} </span>)}
        </p>
      )}

      {p.followups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {p.followups.map((f) => (
            <button key={f} type="button" onClick={() => p.onSubmitText(f + " (topic: " + (p.userTranscript || p.activeTopic.title) + ")")} className={`${chip} bg-[#00E5FF]`}>{f}</button>
          ))}
        </div>
      )}

      {p.quiz && <QuizBlock key={p.quiz.question} quiz={p.quiz} onAnswer={p.onQuizAnswer} />}

      <div className="flex flex-wrap items-center gap-3">
        {p.explanation && (
          <button type="button" onClick={share} className={`${chip} bg-[#B6FF3B] flex items-center gap-1`}><Share2 className="w-4 h-4" />{copied ? "LINK COPY HO GAYA!" : "SHARE LINK"}</button>
        )}
        <button type="button" onClick={p.onReset} className="font-mono-label text-xs font-bold underline">RESET SESSION</button>
      </div>
    </div>
  );
};
