import React from "react";

const STACK = ["Next.js 16", "React Three Fiber", "GSAP + Lenis", "Gemini API", "Web Speech API", "Tailwind"];
const POINTS = [
  { t: "VOICE-FIRST HINGLISH", d: "Natural Hinglish bolo, natural Hinglish suno. Mic se seedha tutor tak.", bg: "#FFE600" },
  { t: "LIVE ILLUSTRATED DIAGRAMS", d: "Har jawab ke saath animated flowchart, sirf text nahi.", bg: "#00E5FF" },
  { t: "PHYSICAL 3D DEVICE", d: "Scroll se list chalti hai, click wheel ghoomta hai. Poora hardware feel.", bg: "#B6FF3B" },
];

export const JudgesSection: React.FC = () => (
  <section id="judges" className="px-4 sm:px-8 py-20 bg-[#F5F0E6]">
    <h2 className="font-display text-4xl sm:text-6xl uppercase mb-8">Why it&rsquo;s different</h2>
    <div className="flex flex-wrap gap-3 mb-10">
      {STACK.map((s, i) => (
        <span key={s} className="font-mono-label text-sm font-bold border-[3px] border-black px-3 py-1 shadow-[4px_4px_0_#000] bg-white" style={{ transform: `rotate(${((i * 5) % 7) - 3}deg)` }}>{s}</span>
      ))}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl">
      {POINTS.map((p) => (
        <article key={p.t} className="brutal-card p-5" style={{ background: p.bg }}>
          <h3 className="font-display text-2xl">{p.t}</h3>
          <p className="font-bold mt-2">{p.d}</p>
        </article>
      ))}
    </div>
  </section>
);
