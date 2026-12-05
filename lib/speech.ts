// Voice engine: mic (Web Speech), live mic levels (Web Audio), UI sounds, and natural TTS via /api/tts.
export type SpeechRecognitionLike = {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: any) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
};

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}
export const isSpeechRecognitionSupported = () => !!getSpeechRecognitionCtor();

// ---- tiny UI sounds (muted unless `enabled`) ----
let ctx: AudioContext | null = null;
function beep(freq: number, ms: number, enabled: boolean, type: OscillatorType = "square", gain = 0.04) {
  if (!enabled || typeof window === "undefined") return;
  try {
    ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = gain;
    o.connect(g).connect(ctx.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000);
    o.stop(ctx.currentTime + ms / 1000);
  } catch { /* ignore */ }
}
export const playClickTick = (enabled: boolean) => beep(1800, 25, enabled);
export const playAcceptChime = (enabled: boolean) => { beep(660, 90, enabled, "triangle", 0.06); setTimeout(() => beep(990, 120, enabled, "triangle", 0.06), 90); };

// ---- live mic levels for the waveform (12 bars) ----
export async function startMicAnalyser(onLevels: (bars: number[], avg: number) => void): Promise<() => void> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
    const src = ac.createMediaStreamSource(stream);
    const an = ac.createAnalyser(); an.fftSize = 64;
    src.connect(an);
    const data = new Uint8Array(an.frequencyBinCount);
    let raf = 0;
    const tick = () => {
      an.getByteFrequencyData(data);
      const bars = Array.from({ length: 12 }, (_, i) => Math.max(0.1, (data[i + 1] ?? 0) / 255));
      onLevels(bars, bars.reduce((a, b) => a + b, 0) / bars.length);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); ac.close().catch(() => {}); };
  } catch {
    return () => {};
  }
}

// ---- natural voice (Gemini TTS through /api/tts), sentence by sentence, browser voice as fallback ----
let runId = 0;
let audio: HTMLAudioElement | null = null;
type SpeakOpts = { muted?: boolean; onSentenceIndex?: (i: number) => void; onEnd?: () => void };

export const splitSentences = (t: string) => t.split(/(?<=[.!?।])\s+/).filter(Boolean).slice(0, 10);

async function fetchClip(text: string): Promise<string | null> {
  try {
    const r = await fetch("/api/tts", { method: "POST", body: JSON.stringify({ text }) });
    return r.ok ? URL.createObjectURL(await r.blob()) : null;
  } catch { return null; }
}

export function stopSpeaking() {
  runId++;
  audio?.pause(); audio = null;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

export async function speakHinglish(text: string, opts: SpeakOpts = {}) {
  const { muted, onSentenceIndex, onEnd } = opts;
  if (muted) return;
  stopSpeaking();
  const me = runId;
  const sentences = splitSentences(text);
  if (!sentences.length) { onEnd?.(); return; }
  let next = fetchClip(sentences[0]);
  for (let i = 0; i < sentences.length; i++) {
    const url = await next;
    if (me !== runId) return;
    if (i + 1 < sentences.length) next = fetchClip(sentences[i + 1]); // prefetch
    onSentenceIndex?.(i);
    if (!url) {
      const u = new SpeechSynthesisUtterance(sentences.slice(i).join(" "));
      u.lang = "hi-IN";
      u.onend = () => { if (me === runId) onEnd?.(); };
      speechSynthesis.speak(u);
      return;
    }
    audio = new Audio(url);
    await new Promise<void>((res) => {
      const currentAudio = audio;
      const finish = () => {
        currentAudio?.removeAttribute("src");
        URL.revokeObjectURL(url);
        res();
      };
      currentAudio!.onended = finish;
      currentAudio!.onerror = finish;
      currentAudio!.play().catch(finish);
    });
    if (me !== runId) return;
  }
  onEnd?.();
}
