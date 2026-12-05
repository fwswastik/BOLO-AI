"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const CARDS = [
  { n: "01", t: "BOLO", d: "Mic dabao aur apna doubt Hinglish mein bolo. Typing bhi chalti hai.", bg: "#00E5FF", rot: -2.5 },
  { n: "02", t: "SUNO", d: "AI chai, cricket aur local train ke examples se Hinglish mein samjhata hai.", bg: "#FFE600", rot: 1.5 },
  { n: "03", t: "DEKHO", d: "Concept ka animated flowchart live ban jaata hai. Samajh nahi aaya? Phir se bolo.", bg: "#FF3D8B", rot: -1 },
];

export const HowItWorksSection: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(".how-card", {
        clipPath: "inset(0 100% 0 0)", y: 40, rotate: 8, opacity: 0, stagger: 0.18, duration: 0.8, ease: "power3.out",
        scrollTrigger: { trigger: root.current, start: "top 75%" },
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section id="how" ref={root} className="relative px-4 sm:px-8 py-20 bg-[#F5F0E6] overflow-hidden">
      <div aria-hidden className="absolute -top-4 right-0 font-display text-[18vw] leading-none text-outline-black opacity-10 select-none">HOW</div>
      <h2 className="relative font-display text-4xl sm:text-6xl uppercase mb-10">3 steps. Bas.</h2>
      <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl">
        {CARDS.map((c, i) => (
          <article key={c.n} className="how-card brutal-card p-6 min-h-[240px]" style={{ background: c.bg, transform: `rotate(${c.rot}deg) translateY(${i === 1 ? 18 : 0}px)` }}>
            <div className="font-display text-7xl leading-none">{c.n}</div>
            <h3 className="font-display text-3xl mt-2">{c.t}</h3>
            <p className="font-bold mt-3">{c.d}</p>
          </article>
        ))}
      </div>
    </section>
  );
};
