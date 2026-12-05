"use client";

import React, { useMemo } from "react";
import { SceneDiagram, type Scene } from "./SceneDiagram";

// `mermaidCode` carries the scene JSON (see lib/topics.ts / lib/gemini.ts). Name kept so BoloExperience.tsx works unchanged.
export const DiagramPanel: React.FC<{
  mermaidCode: string;
  isThinking: boolean;
  onMermaidFixed?: (fixed: string) => void;
  onNodeClick?: (label: string) => void;
}> = ({ mermaidCode, isThinking, onNodeClick }) => {
  const scene = useMemo<Scene | null>(() => {
    if (!mermaidCode) return null;
    try { return JSON.parse(mermaidCode) as Scene; } catch { return null; }
  }, [mermaidCode]);

  return (
    <div className="brutal-card bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="font-mono-label text-xs font-bold bg-black text-[#FFE600] px-2 py-1">DIAGRAM</span>
        {isThinking ? <span className="font-mono-label text-xs font-bold animate-pulse">BAN RAHA HAI...</span> : scene && onNodeClick ? <span className="font-mono-label text-xs font-bold">CARD PE CLICK = AUR DETAIL</span> : null}
      </div>
      <div className="min-h-[260px] overflow-x-auto">
        {isThinking && !scene ? (
          <div className="grid grid-cols-3 gap-4 animate-pulse" aria-label="Diagram loading">
            {[0, 1, 2].map((i) => <div key={i} className="h-24 border-4 border-black bg-[#F5F0E6]" />)}
          </div>
        ) : scene ? (
          <SceneDiagram key={mermaidCode} scene={scene} onNodeClick={onNodeClick} />
        ) : (
          <div className="h-[240px] border-4 border-dashed border-black/40 flex items-center justify-center text-center p-6 font-mono-label text-sm font-bold">
            Kuch bolo ya likho. Flowchart yahan live banega!
          </div>
        )}
      </div>
    </div>
  );
};
