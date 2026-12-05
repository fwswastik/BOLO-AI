"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, Sparkles, Volume2 } from "lucide-react";
import { BOLO_TOPICS, LANG_CODE, type TutorLevel, type TutorLanguage } from "@/lib/topics";
import { loadProgress, addXp, recordQuiz, weakTopics, type Progress } from "@/lib/progress";
import type { TutorHistoryTurn, TutorQuiz } from "@/lib/gemini";
import {
  getSpeechRecognitionCtor,
  isSpeechRecognitionSupported,
  playAcceptChime,
  playClickTick,
  speakHinglish,
  startMicAnalyser,
  stopSpeaking,
  type SpeechRecognitionLike,
} from "@/lib/speech";
import type { DeviceScreenMode, TutorStatus } from "./hero/DeviceScreen";
import { DiagramPanel } from "./tutor/DiagramPanel";
import { TranscriptPanel } from "./tutor/TranscriptPanel";
import { BrutalistLoader } from "./ui/BrutalistLoader";
import { CustomCursor } from "./ui/CustomCursor";
import { Navbar } from "./sections/Navbar";
import { HowItWorksSection } from "./sections/HowItWorksSection";
import { TopicWallSection } from "./sections/TopicWallSection";
import { JudgesSection } from "./sections/JudgesSection";
import { FooterSection } from "./sections/FooterSection";

gsap.registerPlugin(ScrollTrigger);

// Lazy-load 3D WebGL canvas client-only to keep initial SSR fast
const Device3D = dynamic(
  () => import("./hero/Device3D").then((mod) => mod.Device3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center">
        <div className="brutal-card bg-[#FFE600] px-5 py-3 font-mono-label text-xs font-bold uppercase animate-pulse">
          LOADING 3D BOLO-1...
        </div>
      </div>
    ),
  }
);

const emptySubscribe = () => () => {};
const subscribeResize = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};

export const BoloExperience: React.FC = () => {
  const [introReady, setIntroReady] = useState(false);
  const reducedMotion = useSyncExternalStore(
    emptySubscribe,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
  const isDesktop = useSyncExternalStore(
    subscribeResize,
    () => window.innerWidth >= 1024,
    () => true
  );
  const browserSpeechSupported = useSyncExternalStore(
    emptySubscribe,
    () => isSpeechRecognitionSupported(),
    () => true
  );

  // Scroll & Device State
  const [scrollProgress, setScrollProgress] = useState(0);
  const [dockProgress, setDockProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [screenMode, setScreenMode] = useState<DeviceScreenMode>("menu");
  const [manualLock, setManualLock] = useState(false);
  const [stageInView, setStageInView] = useState(true);
  const [hapticShake, setHapticShake] = useState(false);

  // Tutor State
  const [status, setStatus] = useState<TutorStatus>("idle");
  const [level, setLevel] = useState<TutorLevel>("BTech");
  const [roastMode, setRoastMode] = useState(false);
  const [language, setLanguage] = useState<TutorLanguage>("Hinglish");
  const [liveMode, setLiveMode] = useState(false);
  const [roast, setRoast] = useState<{ score: number; verdict: string } | null>(null);
  const [progress, setProgress] = useState<Progress>({ xp: 0, streak: 0, lastDay: "", weak: {}, asked: 0 });
  const liveRef = useRef(false);
  const startVoiceRef = useRef<(() => void) | null>(null);
  const [muted, setMuted] = useState(false);
  const [soundTicks, setSoundTicks] = useState(false); // Muted by default

  const [interimTranscript, setInterimTranscript] = useState("");
  const [userTranscript, setUserTranscript] = useState("");
  const [explanation, setExplanation] = useState("");
  const [mermaidCode, setMermaidCode] = useState("");
  const [followups, setFollowups] = useState<string[]>([]);
  const [quiz, setQuiz] = useState<TutorQuiz | undefined>(undefined);
  const [history, setHistory] = useState<TutorHistoryTurn[]>([]);
  const [spokenSentenceIndex, setSpokenSentenceIndex] = useState(-1);

  const [speechSupported, setSpeechSupported] = useState(true);
  const [micError, setMicError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState("");

  // Live audio visualizer state
  const [audioLevels, setAudioLevels] = useState<number[]>(Array(12).fill(0.15));
  const [audioAvgLevel, setAudioAvgLevel] = useState(0);

  const lenisRef = useRef<Lenis | null>(null);
  const heroTriggerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const stopAnalyserRef = useRef<(() => void) | null>(null);
  const prevIndexRef = useRef(0);
  const soundTicksRef = useRef(soundTicks);

  useEffect(() => {
    soundTicksRef.current = soundTicks;
  }, [soundTicks]);

  useEffect(() => {
    setProgress(loadProgress());
  }, []);
  useEffect(() => {
    liveRef.current = liveMode;
  }, [liveMode]);

  const activeTopic = BOLO_TOPICS[activeIndex] ?? BOLO_TOPICS[0];

  // Pause 3D WebGL frameloop when Hero+Demo stage scrolls off-screen
  useEffect(() => {
    if (!stageRef.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setStageInView(entry.isIntersecting);
      },
      { threshold: 0.02 }
    );
    obs.observe(stageRef.current);
    return () => obs.disconnect();
  }, []);

  // Lenis + GSAP ScrollTrigger setup (scroll drives iPod list + wheel + device docking)
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let lenis: Lenis | null = null;
    let rafCb: ((time: number) => void) | null = null;

    if (!prefersReduced) {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);

      rafCb = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(rafCb);
      gsap.ticker.lagSmoothing(0);
    }

    const ctx = gsap.context(() => {
      if (!heroTriggerRef.current) return;

      // Scrub hero scroll -> LCD list progress (0..0.80) and docking transition (0.80..1.0)
      ScrollTrigger.create({
        trigger: heroTriggerRef.current,
        start: "top top",
        end: "bottom top",
        scrub: 0.75,
        onUpdate: (self) => {
          const p = self.progress;
          const menuPhase = Math.min(1, p / 0.76);
          const dockPhase = Math.max(0, Math.min(1, (p - 0.76) / 0.2));

          setScrollProgress(menuPhase);
          setDockProgress(dockPhase);

          if (!manualLock) {
            const idx = Math.min(
              BOLO_TOPICS.length - 1,
              Math.max(0, Math.round(menuPhase * (BOLO_TOPICS.length - 1)))
            );
            if (idx !== prevIndexRef.current) {
              prevIndexRef.current = idx;
              setActiveIndex(idx);
              playClickTick(soundTicksRef.current);
            }
          }

          // Automatically flip to Tutor UI when pinned scroll finishes
          if (p >= 0.8) {
            setScreenMode("tutor");
          } else if (!manualLock && p < 0.72) {
            setScreenMode("menu");
          }
        },
      });
    });

    // Hero Headline SplitText-style letter stagger
    if (!prefersReduced && introReady) {
      gsap.fromTo(
        ".hero-letter",
        { y: 60, opacity: 0, rotate: -6 },
        {
          y: 0,
          opacity: 1,
          rotate: 0,
          duration: 0.65,
          stagger: 0.03,
          ease: "back.out(1.6)",
        }
      );
    }

    return () => {
      ctx.revert();
      if (rafCb) gsap.ticker.remove(rafCb);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, [introReady, manualLock]);

  const scrollToTarget = useCallback((target: string) => {
    if (target === "top") {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { duration: 1.1 });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }
    const el = document.querySelector(target);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el as HTMLElement, { offset: -68, duration: 1.1 });
    } else {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  const triggerHaptic = useCallback(() => {
    setHapticShake(true);
    setTimeout(() => setHapticShake(false), 180);
  }, []);

  // Core AI Streaming Call to /api/tutor
  const askTutor = useCallback(
    async (promptText: string, topicOverride?: string, image?: { mime: string; data: string }) => {
      const cleaned = promptText.trim();
      if (!cleaned && !image) return;

      stopSpeaking();
      setApiError(null);
      setMicError(null);
      setLastPrompt(cleaned);
      setUserTranscript(cleaned);
      setInterimTranscript("");
      setExplanation("");
      setMermaidCode("");
      setFollowups([]);
      setQuiz(undefined);
      setSpokenSentenceIndex(-1);
      setRoast(null);
      setStatus("thinking");
      setScreenMode("tutor");
      setManualLock(true);

      const topicTitle = topicOverride ?? activeTopic.title;

      try {
        const res = await fetch("/api/tutor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: cleaned,
            topic: topicTitle,
            history,
            level,
            roastMode,
            language,
            image,
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `Server error (${res.status})`);
        }

        if (!res.body) {
          throw new Error("Streaming response unavailable");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let finalReceived = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.trim()) continue;
            let event: Record<string, unknown>;
            try {
              event = JSON.parse(line);
            } catch {
              continue;
            }

            if (event.type === "partial" && typeof event.explanation === "string") {
              setExplanation(event.explanation);
            } else if (event.type === "error") {
              throw new Error(
                typeof event.error === "string"
                  ? event.error
                  : "Oops, Gemini so gaya!"
              );
            } else if (event.type === "done" && event.data) {
              finalReceived = true;
              const data = event.data as {
                explanation: string;
                mermaid: string;
                followups: string[];
                quiz?: TutorQuiz;
                score?: number;
                verdict?: string;
              };
              setExplanation(data.explanation);
              setMermaidCode(data.mermaid ?? "");
              setFollowups(data.followups ?? []);
              setQuiz(data.quiz);
              setRoast(typeof data.score === "number" ? { score: data.score, verdict: data.verdict ?? "" } : null);
              setProgress(addXp(5));
              setHistory((prev) => [
                ...prev.slice(-6),
                { role: "user", content: cleaned },
                { role: "assistant", content: data.explanation },
              ]);

              setStatus(muted ? "idle" : "speaking");
              speakHinglish(data.explanation, {
                muted,
                onSentenceIndex: setSpokenSentenceIndex,
                onEnd: () => {
                  setStatus("idle");
                  setSpokenSentenceIndex(-1);
                  // Live baatcheet: listen again automatically after the answer is spoken
                  if (liveRef.current) window.setTimeout(() => startVoiceRef.current?.(), 500);
                },
              });
            }
          }
        }

        if (!finalReceived) {
          setStatus("idle");
        }
      } catch (err) {
        setStatus("error");
        setApiError(
          err instanceof Error ? err.message : "Oops, Gemini so gaya!"
        );
      }
    },
    [activeTopic.title, history, language, level, muted, roastMode]
  );

  // Stop Mic & Analyser cleanly
  const stopVoiceCapture = useCallback(() => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
    if (stopAnalyserRef.current) {
      stopAnalyserRef.current();
      stopAnalyserRef.current = null;
    }
    setAudioAvgLevel(0);
    setAudioLevels(Array(12).fill(0.15));
  }, []);

  // Start SpeechRecognition (hi-IN with en-IN fallback) + Live Audio Waveform
  const startVoiceCapture = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechSupported(false);
      setMicError("Mic ke liye Chrome use karo — neeche type karke poocho!");
      scrollToTarget("#demo");
      return;
    }

    stopSpeaking();
    stopVoiceCapture();
    setMicError(null);
    setApiError(null);
    setInterimTranscript("");
    setStatus("listening");
    setScreenMode("tutor");
    setManualLock(true);

    let synthWaveInterval: number | null = null;
    const stopSynthWave = () => {
      if (synthWaveInterval !== null) {
        window.clearInterval(synthWaveInterval);
        synthWaveInterval = null;
      }
    };

    const launchRecognition = (
      lang: string,
      allowLangFallback: boolean,
      allowMicAnalyser: boolean
    ) => {
      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;

      let latestFinal = "";

      rec.onstart = () => {
        if (recognitionRef.current !== rec) return;
        if (allowMicAnalyser) {
          // Attach Web Audio analyser AFTER SpeechRecognition locks cleanly
          startMicAnalyser((bars, avg) => {
            if (recognitionRef.current !== rec) return;
            setAudioLevels(bars);
            setAudioAvgLevel(avg);
          }).then((stopFn) => {
            if (recognitionRef.current === rec) {
              stopAnalyserRef.current = stopFn;
            } else {
              stopFn();
            }
          });
        } else {
          // Gentle synthetic waveform when getUserMedia is bypassed
          synthWaveInterval = window.setInterval(() => {
            const bars = Array.from({ length: 12 }, () => 0.25 + Math.random() * 0.6);
            setAudioLevels(bars);
            setAudioAvgLevel(0.45);
          }, 90);
        }
      };

      rec.onresult = (event) => {
        if (recognitionRef.current !== rec) return;
        let interim = "";
        let finalStr = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? "";
          if (res.isFinal) {
            finalStr += text;
          } else {
            interim += text;
          }
        }
        if (interim) setInterimTranscript(interim);
        if (finalStr.trim()) {
          latestFinal = finalStr.trim();
          setInterimTranscript(latestFinal);
        }
      };

      rec.onerror = (event) => {
        if (recognitionRef.current !== rec) return;
        stopSynthWave();

        // Ignore benign abort errors triggered when user clicks STOP/RESET
        if (event.error === "aborted") {
          return;
        }

        if (event.error === "language-not-supported" && allowLangFallback) {
          launchRecognition("en-IN", false, allowMicAnalyser);
          return;
        }

        // If getUserMedia conflicted with SpeechRecognition audio capture, retry without analyser
        if (event.error === "audio-capture" && allowMicAnalyser) {
          if (stopAnalyserRef.current) {
            stopAnalyserRef.current();
            stopAnalyserRef.current = null;
          }
          launchRecognition(lang, allowLangFallback, false);
          return;
        }

        stopVoiceCapture();
        setStatus("idle");

        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setMicError(
            "Mic permission blocked hai — browser bar ke 🔒 icon se Allow karo, ya neeche type/sample run karo!"
          );
        } else if (event.error === "network") {
          setMicError(
            "Browser Speech server blocked/offline hai (embedded browser ya Brave/Arc mein hota hai). Chrome use karo ya neeche type karo!"
          );
        } else if (event.error === "audio-capture") {
          setMicError(
            "Mic device nahi mila ya busy hai — neeche type karke pooch sakte ho!"
          );
        } else if (event.error === "no-speech") {
          setMicError("Awaz nahi aayi! Phir se BOLO dabao aur mic ke paas bolo.");
        } else {
          setMicError(`Mic error (${event.error}) — neeche type karke try karo.`);
        }
      };

      rec.onend = () => {
        stopSynthWave();
        // Ignore stale onend from replaced recognition instances (e.g. hi-IN -> en-IN fallback)
        if (recognitionRef.current !== rec) return;
        stopVoiceCapture();
        if (latestFinal) {
          askTutor(latestFinal);
        } else {
          setStatus((cur) => (cur === "listening" ? "idle" : cur));
        }
      };

      try {
        // Must be called synchronously inside user click gesture!
        rec.start();
      } catch (err) {
        stopSynthWave();
        stopVoiceCapture();
        setStatus("idle");
        setMicError(
          `Mic start nahi ho paaya (${err instanceof Error ? err.message : "unknown"}) — neeche type karo!`
        );
      }
    };

    launchRecognition(LANG_CODE[language], language === "Hinglish" || language === "Hindi", true);
  }, [askTutor, language, scrollToTarget, stopVoiceCapture]);

  useEffect(() => {
    startVoiceRef.current = startVoiceCapture;
  }, [startVoiceCapture]);

  // Hardware ACCEPT button handler
  const handleAccept = useCallback(() => {
    playAcceptChime(soundTicks);
    triggerHaptic();
    setManualLock(true);
    setScreenMode("tutor");
    if (status === "listening") {
      stopVoiceCapture();
      setStatus("idle");
      return;
    }
    startVoiceCapture();
  }, [soundTicks, startVoiceCapture, status, stopVoiceCapture, triggerHaptic]);

  // Hardware RESET button handler
  const handleReset = useCallback(() => {
    playClickTick(soundTicks);
    triggerHaptic();
    stopVoiceCapture();
    stopSpeaking();
    setManualLock(false);
    setActiveIndex(0);
    prevIndexRef.current = 0;
    setScreenMode("menu");
    setStatus("idle");
    setInterimTranscript("");
    setUserTranscript("");
    setExplanation("");
    setMermaidCode("");
    setFollowups([]);
    setQuiz(undefined);
    setHistory([]);
    setApiError(null);
    setMicError(null);
    setSpokenSentenceIndex(-1);
    setRoast(null);
    scrollToTarget("top");
  }, [scrollToTarget, soundTicks, stopVoiceCapture, triggerHaptic]);

  // Click Wheel step handler
  const handleWheelStep = useCallback(
    (delta: number) => {
      playClickTick(soundTicks);
      setManualLock(true);
      setActiveIndex((prev) => {
        const next = (prev + delta + BOLO_TOPICS.length) % BOLO_TOPICS.length;
        prevIndexRef.current = next;
        return next;
      });
    },
    [soundTicks]
  );

  // Offline Demo Sample Fallback (so judges can test even without API key)
  const handleUseOfflineSample = useCallback(() => {
    setApiError(null);
    setStatus("speaking");
    setScreenMode("tutor");
    setUserTranscript(activeTopic.sampleQuestion);
    setExplanation(activeTopic.offlineSample.explanation);
    setMermaidCode(activeTopic.offlineSample.mermaid);
    setFollowups(activeTopic.offlineSample.followups);
    speakHinglish(activeTopic.offlineSample.explanation, {
      muted,
      onSentenceIndex: setSpokenSentenceIndex,
      onEnd: () => {
        setStatus("idle");
        setSpokenSentenceIndex(-1);
      },
    });
  }, [activeTopic, muted]);

  // Clicking a topic in LCD or Topic Wall loads it into Demo & explains
  const handlePickTopicFromWall = useCallback(
    (index: number) => {
      const chosen = BOLO_TOPICS[index] ?? BOLO_TOPICS[0];
      playAcceptChime(soundTicks);
      setManualLock(true);
      setActiveIndex(index);
      prevIndexRef.current = index;
      setScreenMode("tutor");
      scrollToTarget("#demo");
      askTutor(chosen.sampleQuestion, chosen.title);
    },
    [askTutor, scrollToTarget, soundTicks]
  );

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      if (next) { stopSpeaking(); setLiveMode(false); }
      return next;
    });
  }, []);

  // Share link: the answer travels inside the URL hash, so anyone can open it (no server needed)
  const handleShare = useCallback(async () => {
    try {
      const payload = { q: userTranscript, e: explanation, m: mermaidCode, f: followups };
      const enc = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
      const url = `${window.location.origin}${window.location.pathname}#s=${enc}`;
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  }, [explanation, followups, mermaidCode, userTranscript]);

  useEffect(() => {
    if (!window.location.hash.startsWith("#s=")) return;
    try {
      const p = JSON.parse(decodeURIComponent(escape(atob(window.location.hash.slice(3)))));
      setUserTranscript(String(p.q ?? ""));
      setExplanation(String(p.e ?? ""));
      setMermaidCode(String(p.m ?? ""));
      setFollowups(Array.isArray(p.f) ? p.f.map(String).slice(0, 3) : []);
      setScreenMode("tutor");
      setManualLock(true);
      window.setTimeout(() => document.querySelector("#demo")?.scrollIntoView({ behavior: "smooth" }), 1500);
    } catch {
      // bad link: ignore
    }
  }, []);

  const handleQuizAnswer = useCallback(
    (correct: boolean) => setProgress(recordQuiz(userTranscript || activeTopic.title, correct)),
    [activeTopic.title, userTranscript]
  );

  const handleNodeClick = useCallback(
    (label: string) =>
      askTutor(`"${label}" ko aur detail mein samjhao (pichla topic: ${userTranscript || activeTopic.title})`),
    [activeTopic.title, askTutor, userTranscript]
  );

  const heroHeadlineLines = useMemo(
    () => [
      { text: "BOL.", color: "#0A0A0A" },
      { text: "SAMAJH.", color: "#FF3D8B" },
      { text: "SEEKH.", color: "#0A0A0A" },
    ],
    []
  );

  const hideMobileOverlayInDemo = !isDesktop && dockProgress > 0.85;

  return (
    <div id="top" className="min-h-screen flex flex-col">
      <BrutalistLoader onComplete={() => setIntroReady(true)} />
      <CustomCursor />

      <Navbar
        onNavigate={scrollToTarget}
        onTryKaro={() => {
          setManualLock(true);
          setScreenMode("tutor");
          scrollToTarget("#demo");
        }}
      />

      <main className="flex-1">
        {/*
          CONTINUOUS HERO + DEMO STAGE
          The 3D <Canvas> stays mounted inside a single sticky viewport across #hero and #demo
          so the handheld transitions seamlessly from Hero showcase into the left dock of Live Demo.
        */}
        <div ref={stageRef} className="relative bg-[#F5F0E6]">
          {/* Sticky 3D Canvas Layer */}
          <div
            className={`sticky top-16 h-[calc(100vh-4rem)] w-full z-20 pointer-events-none transition-opacity duration-300 ${
              hideMobileOverlayInDemo ? "opacity-0" : "opacity-100"
            }`}
          >
            {/* Hero Background Layer (fades cleanly as device docks into Demo) */}
            <div
              className="absolute inset-0 overflow-hidden px-4 sm:px-8 pt-6 sm:pt-10 pb-8 flex flex-col justify-between transition-opacity duration-300"
              style={{
                opacity: Math.max(0, 1 - dockProgress * 1.45),
              }}
            >
              {/* Giant Outlined Backdrop Word */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none font-display text-[24vw] leading-[0.8] uppercase text-outline-black opacity-10 absolute -bottom-6 -left-4 whitespace-nowrap"
              >
                HINGLISH AI
              </div>

              {/* Top Floating Stickers + Headline */}
              <div className="max-w-7xl mx-auto w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 items-start gap-4">
                <div className="lg:col-span-7 space-y-3 sm:space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-label text-xs font-bold uppercase px-3 py-1 bg-[#FFE600] border-[3px] border-black shadow-[4px_4px_0_#0A0A0A] -rotate-2">
                      Hinglish
                    </span>
                    <span className="font-mono-label text-xs font-bold uppercase px-3 py-1 bg-[#00E5FF] border-[3px] border-black shadow-[4px_4px_0_#0A0A0A] rotate-2">
                      Voice-first
                    </span>
                    <span className="font-mono-label text-xs font-bold uppercase px-3 py-1 bg-[#7C3AED] text-white border-[3px] border-black shadow-[4px_4px_0_#0A0A0A] -rotate-1 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      Powered by Gemini
                    </span>
                  </div>

                  {/* Giant Headline */}
                  <h1
                    className="font-display uppercase tracking-tighter select-none"
                    style={{
                      fontSize: "clamp(3.3rem, 10.5vw, 9.2rem)",
                      lineHeight: 0.85,
                    }}
                  >
                    {heroHeadlineLines.map((line, lIdx) => (
                      <span key={lIdx} className="block overflow-hidden">
                        {line.text.split("").map((ch, cIdx) => (
                          <span
                            key={cIdx}
                            className="hero-letter inline-block"
                            style={{ color: line.color }}
                          >
                            {ch}
                          </span>
                        ))}
                      </span>
                    ))}
                  </h1>

                  <p className="max-w-md bg-white border-[3px] border-black p-3 shadow-[5px_5px_0_#0A0A0A] text-sm sm:text-base font-bold -rotate-[0.6deg]">
                    Bol ke seekho. Hinglish mein poocho, AI turant Hinglish mein samjhayega — aur live flowchart bhi banayega!
                  </p>
                </div>

                {/* Decorative Brutalist Burst SVG */}
                <div
                  aria-hidden="true"
                  className="hidden lg:flex lg:col-span-5 justify-end items-start pt-2"
                >
                  <svg
                    width="92"
                    height="92"
                    viewBox="0 0 100 100"
                    className="rotate-12 drop-shadow-[4px_4px_0_#0A0A0A]"
                  >
                    <polygon
                      points="50,2 62,32 95,22 74,49 98,74 64,70 55,98 38,70 6,78 24,50 4,25 36,33"
                      fill="#B6FF3B"
                      stroke="#0A0A0A"
                      strokeWidth="5"
                    />
                  </svg>
                </div>
              </div>

              {/* Scroll Hint Arrow */}
              <div className="max-w-7xl mx-auto w-full flex items-center justify-between relative z-10">
                <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#FFE600] border-[3px] border-black shadow-[4px_4px_0_#0A0A0A] font-mono-label text-xs font-bold uppercase">
                  <ArrowDown className="w-4 h-4 animate-bounce" />
                  <span>SCROLL TO SPIN CLICK WHEEL & PICK TOPIC</span>
                </div>

                <div className="hidden sm:flex items-center gap-2 font-mono-label text-xs font-bold bg-white px-3 py-1.5 border-[3px] border-black">
                  <span>TOPIC:</span>
                  <span className="text-[#7C3AED]">
                    {activeTopic.indexLabel} {activeTopic.title}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive 3D Canvas Container (always full width so camera aspect never jumps) */}
            <div
              className="absolute inset-0 w-full pointer-events-auto"
              style={{
                clipPath:
                  dockProgress > 0.5 && isDesktop
                    ? "inset(0 54% 0 0)"
                    : undefined,
              }}
            >
              <Device3D
                topics={BOLO_TOPICS}
                activeIndex={activeIndex}
                scrollProgress={scrollProgress}
                dockProgress={dockProgress}
                screenMode={screenMode}
                status={status}
                interimTranscript={interimTranscript}
                userTranscript={userTranscript}
                explanation={explanation}
                audioLevels={audioLevels}
                audioAvgLevel={audioAvgLevel}
                muted={muted}
                inView={stageInView}
                reducedMotion={reducedMotion}
                introReady={introReady}
                hapticShake={hapticShake}
                onSelectTopic={(idx) => {
                  setManualLock(true);
                  setActiveIndex(idx);
                  prevIndexRef.current = idx;
                  playClickTick(soundTicks);
                }}
                onWheelStep={handleWheelStep}
                onAccept={handleAccept}
                onReset={handleReset}
                onToggleMode={() => {
                  playClickTick(soundTicks);
                  setManualLock(true);
                  setScreenMode((m) => (m === "menu" ? "tutor" : "menu"));
                }}
                onToggleMute={handleToggleMute}
              />
            </div>

            {/* Keyboard Accessibility Controls for 3D Hardware Buttons */}
            <div className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:bottom-4 focus-within:left-4 focus-within:z-50 focus-within:flex focus-within:gap-2 focus-within:bg-white focus-within:p-2 focus-within:border-[3px] focus-within:border-black pointer-events-auto">
              <button
                type="button"
                onClick={() => handleWheelStep(-1)}
                className="brutal-btn bg-[#FFE600] px-2 py-1 text-xs font-bold"
              >
                Prev Topic
              </button>
              <button
                type="button"
                onClick={() => handleWheelStep(1)}
                className="brutal-btn bg-[#FFE600] px-2 py-1 text-xs font-bold"
              >
                Next Topic
              </button>
              <button
                type="button"
                onClick={handleAccept}
                className="brutal-btn bg-[#B6FF3B] px-2 py-1 text-xs font-bold"
              >
                Accept / Start Mic
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="brutal-btn bg-[#FF3D8B] text-white px-2 py-1 text-xs font-bold"
              >
                Reset Device
              </button>
            </div>
          </div>

          {/* Pinned Scroll Distance Spacer for Hero */}
          <div
            ref={heroTriggerRef}
            aria-hidden="true"
            className="h-[220vh] lg:h-[310vh] pointer-events-none"
          />

          {/* Striped Transition Divider */}
          <div className="brutal-stripe-divider relative z-30" />

          {/* SECTION 3: LIVE DEMO WORKSPACE */}
          <section
            id="demo"
            className="relative py-12 sm:py-16 px-4 sm:px-6 bg-[#F5F0E6]"
          >
            <div className="max-w-7xl mx-auto">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-8 relative z-30">
                <div>
                  <span className="font-mono-label text-xs font-bold uppercase px-2.5 py-1 bg-[#B6FF3B] border-[3px] border-black shadow-[4px_4px_0_#0A0A0A] inline-block mb-2 -rotate-1">
                    LIVE TUTOR LAB
                  </span>
                  <h2 className="font-display text-3xl sm:text-5xl uppercase leading-none">
                    BOLO-1 × LIVE FLOWCHART
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="hidden lg:flex items-center gap-1.5 bg-white border-[3px] border-black px-2.5 py-1.5 shadow-[3px_3px_0_#0A0A0A]">
                    <span className="font-mono-label text-[11px] font-bold">
                      TOPIC WHEEL:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleWheelStep(-1)}
                      className="brutal-btn bg-[#FFE600] px-2 py-0.5 text-xs font-bold"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWheelStep(1)}
                      className="brutal-btn bg-[#FFE600] px-2 py-0.5 text-xs font-bold"
                    >
                      ▼
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleUseOfflineSample}
                    data-cursor-label="CLICK"
                    className="brutal-btn bg-[#FFE600] px-3.5 py-2 font-mono-label text-xs font-bold uppercase flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4" />
                    1-CLICK INSTANT SAMPLE ({activeTopic.title})
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 5 Cols: Open Dock Frame for Sticky 3D Device on Desktop, Compact Hardware Card on Mobile */}
                <div className="lg:col-span-5">
                  {/* Mobile Compact Hardware Console (avoids 3D overlay overlap on small screens) */}
                  <div className="lg:hidden brutal-card bg-[#8b9099] p-4 space-y-3 mb-4">
                    <div className="bg-[#041920] text-[#D8FCFF] border-[3px] border-black p-3 font-mono-label text-xs space-y-2">
                      <div className="flex items-center justify-between border-b border-[#00E5FF]/40 pb-1.5">
                        <span className="text-[#00E5FF] font-bold">
                          BOLO-OS // {activeTopic.indexLabel} {activeTopic.title}
                        </span>
                        <span className="px-1.5 py-0.5 bg-[#7C3AED] text-white text-[10px]">
                          {status.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed line-clamp-4">
                        {explanation ||
                          `Press ACCEPT below or type your Hinglish doubt about ${activeTopic.title}!`}
                      </p>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={handleAccept}
                        className="brutal-btn bg-[#B6FF3B] py-2 font-mono-label text-[11px] font-bold"
                      >
                        ACCEPT
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="brutal-btn bg-[#FF3D8B] text-white py-2 font-mono-label text-[11px] font-bold"
                      >
                        RESET
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWheelStep(-1)}
                        className="brutal-btn bg-[#00E5FF] py-2 font-mono-label text-[11px] font-bold"
                      >
                        PREV
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWheelStep(1)}
                        className="brutal-btn bg-[#FFE600] py-2 font-mono-label text-[11px] font-bold"
                      >
                        NEXT
                      </button>
                    </div>
                  </div>

                  {/* Desktop Open Space where Sticky 3D Device Docks cleanly */}
                  <div className="hidden lg:flex flex-col justify-end min-h-[680px] border-[4px] border-dashed border-[#0A0A0A]/25 p-4 pointer-events-none" />
                </div>

                {/* Right 7 Cols: Diagram + Transcript Panels (z-30 guarantees clickability above canvas) */}
                <div className="lg:col-span-7 space-y-6 relative z-30">
                  <DiagramPanel
                    mermaidCode={mermaidCode}
                    isThinking={status === "thinking"}
                    onMermaidFixed={(fixed) => setMermaidCode(fixed)}
                    onNodeClick={handleNodeClick}
                  />

                  <TranscriptPanel
                    activeTopic={activeTopic}
                    status={status}
                    speechSupported={browserSpeechSupported && speechSupported}
                    micError={micError}
                    apiError={apiError}
                    interimTranscript={interimTranscript}
                    userTranscript={userTranscript}
                    explanation={explanation}
                    spokenSentenceIndex={spokenSentenceIndex}
                    followups={followups}
                    quiz={quiz}
                    level={level}
                    roastMode={roastMode}
                    muted={muted}
                    soundTicks={soundTicks}
                    onChangeLevel={setLevel}
                    onToggleRoast={() => setRoastMode((r) => !r)}
                    onToggleMute={handleToggleMute}
                    onToggleSoundTicks={() => setSoundTicks((s) => !s)}
                    onStartVoice={startVoiceCapture}
                    onStopVoice={() => {
                      stopVoiceCapture();
                      setStatus("idle");
                    }}
                    onSubmitText={(txt) => askTutor(txt)}
                    onReset={handleReset}
                    onRetryLast={() => {
                      if (lastPrompt) askTutor(lastPrompt);
                      else askTutor(activeTopic.sampleQuestion);
                    }}
                    onUseOfflineSample={handleUseOfflineSample}
                    language={language}
                    onChangeLanguage={setLanguage}
                    liveMode={liveMode}
                    onToggleLive={() => setLiveMode((v) => !v)}
                    roast={roast}
                    progress={progress}
                    weak={weakTopics(progress)}
                    onShare={handleShare}
                    onQuizAnswer={handleQuizAnswer}
                    onSubmitImage={(img, txt) => askTutor(txt || "Is photo mein jo hai usse samjhao", undefined, img)}
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="brutal-stripe-divider" />

        <HowItWorksSection />

        <TopicWallSection
          topics={BOLO_TOPICS}
          onPickTopic={handlePickTopicFromWall}
        />

        <JudgesSection />
      </main>

      <FooterSection onNavigate={scrollToTarget} />
    </div>
  );
};
