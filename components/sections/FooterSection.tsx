"use client";

import React from "react";

export const FooterSection: React.FC<{ onNavigate: (t: string) => void }> = ({ onNavigate }) => (
  <footer className="bg-[#0A0A0A] text-[#F5F0E6] px-4 sm:px-8 pt-10 pb-6 overflow-hidden">
    <div className="font-display text-[26vw] leading-[0.8] text-[#FFE600] select-none">BOLO.</div>
    <div className="flex flex-wrap items-center justify-between gap-4 mt-6 font-mono-label text-sm font-bold">
      <div className="flex gap-5">
        <button type="button" onClick={() => onNavigate("#demo")}>Demo</button>
        <button type="button" onClick={() => onNavigate("#how")}>How it works</button>
        <button type="button" onClick={() => onNavigate("#topics")}>Topics</button>
        <button type="button" onClick={() => onNavigate("top")}>↑ Top</button>
      </div>
      <span>Made for GDG Prompt Wars</span>
    </div>
  </footer>
);
