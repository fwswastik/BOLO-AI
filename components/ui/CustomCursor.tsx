"use client";

import React, { useEffect, useRef, useState } from "react";

// Square cursor that inverts over interactive elements and shows data-cursor-label text.
export const CustomCursor: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");
  const [hot, setHot] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    let x = 0, y = 0, cx = 0, cy = 0, raf = 0;
    const move = (e: MouseEvent) => {
      x = e.clientX; y = e.clientY;
      const t = (e.target as HTMLElement | null)?.closest?.("button, a, input, [data-cursor-label]") as HTMLElement | null;
      setHot(!!t);
      setLabel(t?.getAttribute("data-cursor-label") ?? "");
    };
    const loop = () => {
      cx += (x - cx) * 0.25; cy += (y - cy) * 0.25;
      if (ref.current) ref.current.style.transform = `translate(${cx - 10}px, ${cy - 10}px) scale(${hot ? 1.8 : 1})`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("mousemove", move);
    raf = requestAnimationFrame(loop);
    return () => { window.removeEventListener("mousemove", move); cancelAnimationFrame(raf); };
  }, [hot]);

  return (
    <div ref={ref} aria-hidden="true" className="bolo-cursor fixed top-0 left-0 z-[200] pointer-events-none w-5 h-5 border-[3px] border-white bg-white mix-blend-difference flex items-center justify-center">
      {label && <span className="absolute left-6 top-5 font-mono-label text-[10px] font-bold bg-black text-white px-1 mix-blend-normal">{label}</span>}
    </div>
  );
};
