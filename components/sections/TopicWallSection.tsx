"use client";

import React from "react";
import type { BoloTopic } from "@/lib/topics";

export const TopicWallSection: React.FC<{ topics: BoloTopic[]; onPickTopic: (index: number) => void }> = ({ topics, onPickTopic }) => {
  const row = (rev: boolean) => (
    <div className="overflow-hidden py-3" aria-hidden={rev}>
      <div className={`marquee-track ${rev ? "marquee-rev" : ""}`}>
        {[...topics, ...topics, ...topics, ...topics].map((t, i) => (
          <button key={i} type="button" tabIndex={rev ? -1 : 0} data-cursor-label="BOLO" onClick={() => onPickTopic(topics.indexOf(t))}
            className="brutal-btn mx-3 px-5 py-3 font-display text-2xl sm:text-3xl uppercase whitespace-nowrap"
            style={{ background: t.color, transform: `rotate(${((i * 7) % 5) - 2}deg)` }}>
            {t.title} <span className="font-mono-label text-xs align-middle bg-black text-white px-1">{t.tag}</span>
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <section id="topics" className="py-16 bg-[#7C3AED] border-y-4 border-black">
      <h2 className="px-4 sm:px-8 mb-6 font-display text-4xl sm:text-6xl uppercase text-[#FFE600]" style={{ textShadow: "4px 4px 0 #000" }}>Topic wall</h2>
      {row(false)}
      {row(true)}
    </section>
  );
};
