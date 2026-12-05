export type DeviceScreenMode = "menu" | "tutor";
export type TutorStatus = "idle" | "listening" | "thinking" | "speaking" | "error";

export type ScreenState = {
  topics: { indexLabel: string; title: string; tag: string }[];
  listPos: number; // smoothed float index (iPod-style snap handled by the caller)
  mode: DeviceScreenMode;
  status: TutorStatus;
  interim: string; user: string; explanation: string;
  levels: number[]; time: number;
};

export const SCREEN_W = 512;
export const SCREEN_H = 400;
const FONT = '"Space Mono", ui-monospace, Menlo, monospace';

function wrap(g: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (g.measureText(line + word).width > maxW) { out.push(line.trimEnd()); line = ""; }
    line += word + " ";
  }
  if (line.trim()) out.push(line.trimEnd());
  return out;
}

// Draws the LCD (cyan tint, scanlines, vignette) onto a 2D canvas that is used as a texture on the 3D screen plane.
export function drawDeviceScreen(g: CanvasRenderingContext2D, s: ScreenState) {
  g.clearRect(0, 0, SCREEN_W, SCREEN_H);
  g.fillStyle = "#062a30"; g.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // header
  g.fillStyle = "#00E5FF"; g.fillRect(0, 0, SCREEN_W, 40);
  g.fillStyle = "#0A0A0A"; g.font = `700 20px ${FONT}`; g.textBaseline = "alphabetic";
  const head = s.mode === "menu" ? "BOLO-1  > TOPICS" : "BOLO-1  > " + s.status.toUpperCase();
  g.fillText(head, 14, 27);

  g.shadowColor = "#00E5FF"; g.shadowBlur = 6; g.fillStyle = "#8ff";

  if (s.mode === "menu") {
    const row = 52;
    g.save(); g.beginPath(); g.rect(0, 40, SCREEN_W, SCREEN_H - 40); g.clip();
    const sel = Math.round(s.listPos);
    s.topics.forEach((t, i) => {
      const y = 60 + i * row - s.listPos * row + 110; // selected row sits near the middle
      if (i === sel) { g.shadowBlur = 0; g.fillStyle = "#FFE600"; g.fillRect(10, y - 6, SCREEN_W - 20, 46); g.fillStyle = "#0A0A0A"; }
      else { g.shadowBlur = 6; g.fillStyle = "#8ff"; }
      g.font = `700 24px ${FONT}`;
      g.fillText(`${t.indexLabel}  ${t.title}`.slice(0, 26), 24, y + 26);
    });
    g.restore();
  } else {
    g.font = `700 20px ${FONT}`;
    let y = 74;
    if (s.status === "listening") {
      g.fillText("> " + (s.interim || "sun raha hoon..."), 16, y);
      const lines = wrap(g, "> " + (s.interim || ""), 480).slice(-3);
      lines.forEach((l, i) => g.fillText(l, 16, y + i * 26));
      // waveform
      g.shadowBlur = 0;
      s.levels.forEach((v, i) => {
        g.fillStyle = i % 2 ? "#FF3D8B" : "#FFE600";
        const h = 14 + v * 150;
        g.fillRect(26 + i * 40, SCREEN_H - 20 - h, 26, h);
      });
    } else if (s.status === "thinking" && !s.explanation) {
      g.fillText("SOCH RAHA HOON" + ".".repeat(1 + (Math.floor(s.time / 300) % 3)), 16, y);
    } else if (s.explanation) {
      const lines = wrap(g, s.explanation, 480);
      lines.slice(-10).forEach((l, i) => g.fillText(l, 16, y + i * 29));
    } else {
      g.fillText("ACCEPT dabao aur bolo!", 16, y);
      if (s.user) g.fillText("> " + s.user.slice(0, 34), 16, y + 34);
    }
  }

  // scanlines + vignette
  g.shadowBlur = 0; g.fillStyle = "rgba(0,0,0,0.18)";
  for (let y = 0; y < SCREEN_H; y += 4) g.fillRect(0, y, SCREEN_W, 1);
  const gr = g.createRadialGradient(256, 200, 120, 256, 200, 330);
  gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.5)");
  g.fillStyle = gr; g.fillRect(0, 0, SCREEN_W, SCREEN_H);
}
