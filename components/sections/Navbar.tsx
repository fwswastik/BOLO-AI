"use client";

import React from "react";

export const Navbar: React.FC<{ onNavigate: (t: string) => void; onTryKaro: () => void }> = ({ onNavigate, onTryKaro }) => (
  <header className="sticky top-0 z-50 h-16 bg-[#F5F0E6] border-b-4 border-black flex items-center justify-between px-4 sm:px-8">
    <button type="button" onClick={() => onNavigate("top")} className="font-display text-2xl bg-[#FF3D8B] border-4 border-black px-2 -rotate-3 shadow-[4px_4px_0_#000]">BOLO</button>
    <nav aria-label="Main" className="hidden md:flex items-center gap-6 font-mono-label text-sm font-bold">
      <button type="button" onClick={() => onNavigate("#demo")}>Demo</button>
      <button type="button" onClick={() => onNavigate("#how")}>How it works</button>
      <button type="button" onClick={() => onNavigate("#topics")}>Topics</button>
      <button type="button" onClick={() => onNavigate("#judges")}>Team</button>
    </nav>
    <button type="button" data-cursor-label="CLICK" onClick={onTryKaro} className="brutal-btn bg-[#FFE600] px-4 py-2 font-mono-label text-sm font-bold uppercase">Try karo</button>
  </header>
);
