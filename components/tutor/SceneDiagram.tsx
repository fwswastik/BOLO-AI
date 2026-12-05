"use client";

import React, { useMemo } from "react";

export type SceneNode = { id: string; label: string; emoji: string; col: number; row: number };
export type SceneEdge = { from: string; to: string; label?: string };
export type Scene = { title: string; nodes: SceneNode[]; edges: SceneEdge[] };

const COL = ["#FFE600", "#00E5FF", "#FF3D8B", "#B6FF3B", "#B49CFF"];
const CW = 215, CH = 175, BW = 170, BH = 116;

// Animated, illustrated flow (emoji cards + drawn arrows). Replaces Mermaid in DiagramPanel.
// Remount with a new `key` per answer so the entrance animation replays.
export const SceneDiagram: React.FC<{ scene: Scene; onNodeClick?: (label: string) => void }> = ({ scene, onNodeClick }) => {
  const layout = useMemo(() => {
    const used = new Set<string>();
    const nodes = (scene.nodes ?? []).slice(0, 9).map((n, i) => {
      let c = Math.min(3, Math.max(0, Number(n.col) || 0));
      let r = Math.min(2, Math.max(0, Number(n.row) || 0));
      for (let k = 0; k < 12 && used.has(`${c},${r}`); k++) {
        c = (c + 1) % 4;
        if (k % 4 === 3) r = (r + 1) % 3;
      }
      used.add(`${c},${r}`);
      return {
        id: String(n.id),
        label: String(n.label ?? "").slice(0, 24),
        emoji: String(n.emoji ?? "✨").slice(0, 4),
        c, r, t: i * 0.55, i,
        x: c * CW + CW / 2,
        y: r * CH + CH / 2 + 50,
      };
    });
    const by = new Map(nodes.map((n) => [n.id, n]));
    const edges = (scene.edges ?? []).flatMap((e) => {
      const a = by.get(String(e.from)), b = by.get(String(e.to));
      if (!a || !b || a === b) return [];
      const dx = b.x - a.x, dy = b.y - a.y;
      const k = Math.min(BW / 2 / Math.abs(dx || 1e-6), BH / 2 / Math.abs(dy || 1e-6)) + 0.02;
      const s = { x: a.x + dx * k, y: a.y + dy * k };
      const t = { x: b.x - dx * k, y: b.y - dy * k };
      return [{ s, t, ang: (Math.atan2(dy, dx) * 180) / Math.PI, delay: Math.max(a.t, b.t) + 0.3, label: e.label ? String(e.label).slice(0, 20) : "" }];
    });
    const mc = Math.max(0, ...nodes.map((n) => n.c));
    const mr = Math.max(0, ...nodes.map((n) => n.r));
    return { nodes, edges, W: (mc + 1) * CW, H: (mr + 1) * CH + 50 };
  }, [scene]);

  if (!layout.nodes.length) return null;

  return (
    <svg viewBox={`0 0 ${layout.W} ${layout.H}`} role="img" aria-label={scene.title} className="w-full h-auto">
      <style>{`
        .sd-n{transform-box:fill-box;transform-origin:center;animation:sd-pop .5s cubic-bezier(.2,1.6,.4,1) both}
        .sd-e{stroke-dasharray:1;stroke-dashoffset:1;animation:sd-dr .6s ease-out forwards}
        .sd-a{opacity:0;animation:sd-fi .2s forwards}
        .sd-em{transform-box:fill-box;transform-origin:center;animation:sd-bob 2.4s ease-in-out infinite}
        @keyframes sd-pop{from{transform:scale(0) rotate(-12deg);opacity:0}to{opacity:1}}
        @keyframes sd-dr{to{stroke-dashoffset:0}}
        @keyframes sd-fi{to{opacity:1}}
        @keyframes sd-bob{50%{transform:translateY(-5px) rotate(4deg)}}
        @media (prefers-reduced-motion:reduce){.sd-n,.sd-e,.sd-a,.sd-em{animation:none!important;opacity:1!important;stroke-dashoffset:0!important}}
      `}</style>
      <text x={10} y={28} fontFamily="Archivo Black, sans-serif" fontSize={24} fill="#0A0A0A">
        {String(scene.title ?? "").toUpperCase().slice(0, 40)}
      </text>
      {layout.edges.map((e, i) => (
        <g key={i}>
          <path d={`M${e.s.x} ${e.s.y}L${e.t.x} ${e.t.y}`} pathLength={1} fill="none" stroke="#0A0A0A" strokeWidth={5} strokeLinecap="round" className="sd-e" style={{ animationDelay: `${e.delay}s` }} />
          <polygon points="0,0 -18,-10 -18,10" fill="#0A0A0A" className="sd-a" transform={`translate(${e.t.x} ${e.t.y}) rotate(${e.ang})`} style={{ animationDelay: `${e.delay + 0.55}s` }} />
          {e.label && (
            <text x={(e.s.x + e.t.x) / 2} y={(e.s.y + e.t.y) / 2 - 8} textAnchor="middle" fontFamily="Space Mono, monospace" fontSize={13} fontWeight={700} fill="#0A0A0A" stroke="#F5F0E6" strokeWidth={4} paintOrder="stroke" className="sd-a" style={{ animationDelay: `${e.delay + 0.3}s` }}>
              {e.label}
            </text>
          )}
        </g>
      ))}
      {layout.nodes.map((n) => (
        <g key={n.id} className="sd-n" data-cursor-label={onNodeClick ? "DETAIL" : undefined} role={onNodeClick ? "button" : undefined} tabIndex={onNodeClick ? 0 : undefined} aria-label={onNodeClick ? `${n.label}: aur detail mein samjhao` : undefined}
          onClick={() => onNodeClick?.(n.label)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onNodeClick?.(n.label); }}
          style={{ animationDelay: `${n.t}s`, cursor: onNodeClick ? "pointer" : undefined }} transform={`rotate(${((n.i * 37) % 7 - 3) * 0.8} ${n.x} ${n.y})`}>
          <rect x={n.x - BW / 2 + 7} y={n.y - BH / 2 + 7} width={BW} height={BH} fill="#0A0A0A" />
          <rect x={n.x - BW / 2} y={n.y - BH / 2} width={BW} height={BH} fill={COL[n.i % 5]} stroke="#0A0A0A" strokeWidth={4} />
          <text x={n.x} y={n.y + 2} textAnchor="middle" fontSize={40} className="sd-em">{n.emoji}</text>
          <text x={n.x} y={n.y + 38} textAnchor="middle" fontFamily="Space Grotesk, sans-serif" fontSize={n.label.length > 16 ? 14 : 17} fontWeight={700} fill="#0A0A0A">{n.label}</text>
        </g>
      ))}
    </svg>
  );
};
