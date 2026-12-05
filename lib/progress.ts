// XP, daily streak and weak-topic tracking, kept in localStorage (client only).
export type Progress = { xp: number; streak: number; lastDay: string; weak: Record<string, number>; asked: number };
const KEY = "bolo.progress.v1";
const EMPTY: Progress = { xp: 0, streak: 0, lastDay: "", weak: {}, asked: 0 };

const day = (d = new Date()) => d.toLocaleDateString("en-CA");

export function loadProgress(): Progress {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return { ...EMPTY }; }
}
function save(p: Progress) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } return p; }

export function addXp(n: number): Progress {
  const p = loadProgress();
  const today = day();
  if (p.lastDay !== today) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    p.streak = p.lastDay === day(y) ? p.streak + 1 : 1;
    p.lastDay = today;
  }
  p.xp += n; p.asked += 1;
  return save(p);
}

export function recordQuiz(topic: string, correct: boolean): Progress {
  const p = loadProgress();
  const t = topic.slice(0, 60);
  if (correct) { p.xp += 10; if (p.weak[t]) { p.weak[t]--; if (p.weak[t] <= 0) delete p.weak[t]; } }
  else p.weak[t] = (p.weak[t] ?? 0) + 1;
  return save(p);
}

export const weakTopics = (p: Progress) =>
  Object.entries(p.weak).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
