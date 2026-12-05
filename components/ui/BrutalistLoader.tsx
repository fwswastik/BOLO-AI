"use client";

import React, { useEffect, useRef, useState } from "react";

export const BrutalistLoader: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const [n, setN] = useState(0);
  const [gone, setGone] = useState(false);
  const done = useRef(onComplete);
  done.current = onComplete;

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let v = 0;
    const id = window.setInterval(() => {
      v = Math.min(100, v + (reduce ? 25 : 3 + Math.floor(Math.random() * 6)));
      setN(v);
      if (v >= 100) {
        window.clearInterval(id);
        window.setTimeout(() => { setGone(true); done.current(); }, 250);
      }
    }, 40);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div aria-hidden={gone} className="fixed inset-0 z-[100] bg-[#FFE600] flex flex-col items-center justify-center gap-4"
      style={{ clipPath: gone ? "inset(0 0 100% 0)" : "inset(0 0 0 0)", transition: "clip-path .7s cubic-bezier(.7,0,.2,1)", pointerEvents: gone ? "none" : "auto" }}>
      <div className="font-display text-[22vw] leading-none relative select-none">
        <span className="absolute left-1 top-1 text-[#FF3D8B]">BOLO</span>
        <span className="absolute -left-1 -top-1 text-[#00E5FF]">BOLO</span>
        <span className="relative">BOLO</span>
      </div>
      <div className="font-mono-label font-bold text-4xl border-4 border-black bg-white px-4 py-1 shadow-[6px_6px_0_#000]">{String(n).padStart(3, "0")}</div>
    </div>
  );
};
