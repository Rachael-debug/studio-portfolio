// 2D canvas drawings used as textures in the 3D scene.
import { ABOUT, CALENDAR, NOTES, OWNER, Project } from './content';

type G = CanvasRenderingContext2D;
export type Draw = (g: G, w: number, h: number) => void;

export function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function wrapText(g: G, text: string, x: number, y: number, maxW: number, lh: number) {
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? line + ' ' + word : word;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = test;
  }
  g.fillText(line, x, y);
  return y;
}

export const drawGrain: Draw = (g, w, h) => {
  const r = seeded(3);
  g.fillStyle = '#c97a3d';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${r() > 0.5 ? '120,62,25' : '235,160,100'},${0.08 + r() * 0.12})`;
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    const y = r() * h;
    g.moveTo(0, y);
    g.bezierCurveTo(w * 0.3, y + r() * 14 - 7, w * 0.7, y + r() * 14 - 7, w, y + r() * 10 - 5);
    g.stroke();
  }
};

/** Draws an image scaled to cover the box (like CSS object-fit: cover), anchored to the top. */
export function cover(g: G, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s, sh = h / s;
  g.drawImage(img, (img.naturalWidth - sw) / 2, 0, sw, sh, x, y, w, h);
}

export const drawScreen = (p: Project, img: HTMLImageElement | null): Draw => (g, w, h) => {
  if (img) {
    g.fillStyle = '#111';
    g.fillRect(0, 0, w, h);
    cover(g, img, 0, 0, w, h);
    const grad = g.createLinearGradient(0, h - 130, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,.78)');
    g.fillStyle = grad;
    g.fillRect(0, h - 130, w, 130);
    g.fillStyle = '#fff';
    g.font = '700 34px Tektur, "Inter Tight", sans-serif';
    g.fillText(p.title, 32, h - 52);
    g.font = '500 19px Inter, sans-serif';
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillText(p.meta + '  ·  ' + p.tags.join(', '), 32, h - 22);
    return;
  }
  g.fillStyle = p.color;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.font = '500 22px "Inter Tight", sans-serif';
  g.fillText(p.meta, 48, 70);
  g.fillStyle = '#fff';
  g.font = '700 50px Tektur, "Inter Tight", sans-serif';
  const y = wrapText(g, p.title, 48, 140, 440, 56);
  g.font = '400 21px Inter, sans-serif';
  g.fillStyle = 'rgba(255,255,255,.85)';
  wrapText(g, p.text, 48, y + 50, 430, 30);
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.beginPath(); g.roundRect(560, 48, 420, 400, 18); g.fill();
  g.fillStyle = '#fbf8f4';
  g.beginPath(); g.roundRect(552, 38, 420, 400, 18); g.fill();
  g.fillStyle = p.color;
  g.beginPath(); g.roundRect(552, 38, 420, 64, [18, 18, 0, 0]); g.fill();
  g.fillStyle = '#fff';
  g.font = '600 20px Inter, sans-serif';
  g.fillText(p.title.slice(0, 28), 576, 78);
  for (let i = 0; i < 4; i++) {
    const yy = 124 + i * 76;
    g.fillStyle = '#ece5dc';
    g.beginPath(); g.roundRect(576, yy, 372, 60, 10); g.fill();
    g.fillStyle = i === 1 ? p.color : '#c9bfb3';
    g.beginPath(); g.arc(606, yy + 30, 13, 0, 7); g.fill();
    g.fillStyle = '#8a7f73';
    g.fillRect(632, yy + 20, 150 + ((i * 53) % 90), 9);
    g.fillStyle = '#b7ada2';
    g.fillRect(632, yy + 36, 90 + ((i * 37) % 70), 7);
  }
};

/** A polaroid print: screenshot (or a colour block) with a handwritten caption. */
export const drawPolaroid = (p: Project, img: HTMLImageElement | null): Draw => (g, w, h) => {
  g.fillStyle = '#f7f4ee';
  g.fillRect(0, 0, w, h);
  const pad = w * 0.07, iw = w - pad * 2, ih = iw * 0.92;
  if (img) cover(g, img, pad, pad, iw, ih);
  else {
    g.fillStyle = p.color;
    g.fillRect(pad, pad, iw, ih);
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.font = `700 ${Math.round(w * 0.09)}px Tektur, sans-serif`;
    wrapText(g, p.title, pad + 14, pad + 50, iw - 28, w * 0.1);
  }
  g.fillStyle = '#2a2622';
  g.font = `600 ${Math.round(w * 0.1)}px Caveat, cursive`;
  const cap = p.title.length > 18 ? p.title.split(' ').slice(0, 2).join(' ') : p.title;
  g.fillText(cap, pad + 4, h - pad * 1.4);
};

export const drawLaptop: Draw = (g, w, h) => {
  g.fillStyle = '#16181b';
  g.fillRect(0, 0, w, h);
  const cols = ['#e08a45', '#7fb0e8', '#9fd38a', '#c9bfb3'];
  for (let i = 0; i < 14; i++) {
    g.fillStyle = cols[i % 4];
    g.globalAlpha = 0.85;
    g.fillRect(28 + (i % 3) * 18, 26 + i * 20, 60 + ((i * 47) % 220), 8);
  }
  g.globalAlpha = 1;
};

export const drawPoster: Draw = (g, w, h) => {
  const [first, ...rest] = OWNER.name.split(' ');
  g.fillStyle = '#121212';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#8f8f8f';
  g.font = '500 22px Inter, sans-serif';
  g.fillText('Portfolio 2026', 48, 72);
  g.fillStyle = '#f4f1ec';
  const last = rest.join(' ');
  let size = 118;
  g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`;
  while (size > 50 && Math.max(g.measureText(first).width, g.measureText(last).width) > w - 92) {
    size -= 4;
    g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`;
  }
  g.fillText(first, 44, 330);
  g.fillText(last, 44, 330 + size * 1.02);
  g.fillStyle = '#ffd84a';
  g.fillRect(48, 380 + size, 90, 8);
  g.fillStyle = '#cfcac3';
  g.font = '400 26px Inter, sans-serif';
  OWNER.posterLines.forEach((l, i) => g.fillText(l, 48, 580 + i * 38));
  g.strokeStyle = '#3a3a3a';
  g.lineWidth = 2;
  g.fillStyle = '#8f8f8f';
  g.font = '500 17px Inter, sans-serif';
  Object.keys(NOTES).forEach((s, i) => {
    g.beginPath(); g.moveTo(48 + i * 104, 690); g.lineTo(140 + i * 104, 690); g.stroke();
    g.fillText(s, 48 + i * 104, 720);
  });
};

export const drawArt: Draw = (g, w, h) => {
  g.fillStyle = '#e9e3da';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1f3fb8';
  g.fillRect(0, 0, w, h * 0.62);
  g.fillStyle = '#111';
  g.beginPath(); g.arc(w * 0.7, h * 0.2, w * 0.32, 0, 7); g.fill();
  g.fillStyle = '#e9e3da';
  for (let i = 0; i < 9; i++) {
    g.save(); g.translate(w * 0.25 + i * 14, h * 0.45 + i * 24); g.rotate(-0.5); g.fillRect(0, 0, 70, 10); g.restore();
  }
};

export const drawCalendar: Draw = (g, w, h) => {
  const { year, month, open, busy } = CALENDAR;
  const monthName = new Date(year, month, 1).toLocaleString('en-GB', { month: 'long' });
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  g.fillStyle = '#fbf8f3';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2f6b4a';
  g.fillRect(0, 0, w, 96);
  g.fillStyle = '#fff';
  g.font = '700 42px "Inter Tight", sans-serif';
  g.fillText(`${monthName} ${year}`, 36, 64);
  g.fillStyle = '#2f6b4a';
  g.font = '600 20px Inter, sans-serif';
  ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, i) => g.fillText(d, 48 + i * 80, 138));
  g.font = '500 24px Inter, sans-serif';
  for (let d = 1; d <= days; d++) {
    const idx = d - 1 + first, c = idx % 7, r = Math.floor(idx / 7), x = 36 + c * 80, y = 158 + r * 80;
    g.strokeStyle = '#d7cfc3'; g.lineWidth = 1.5; g.strokeRect(x, y, 80, 80);
    g.fillStyle = '#3a3530'; g.fillText(String(d), x + 10, y + 30);
    if (open.includes(d)) {
      g.strokeStyle = '#e0782f'; g.lineWidth = 4;
      g.beginPath(); g.ellipse(x + 40, y + 52, 30, 18, -0.1, 0, 7); g.stroke();
    }
    if (busy.includes(d)) {
      g.strokeStyle = '#8f877d'; g.lineWidth = 2.5; g.beginPath();
      g.moveTo(x + 12, y + 50); g.lineTo(x + 66, y + 44); g.moveTo(x + 12, y + 64); g.lineTo(x + 50, y + 60); g.stroke();
    }
  }
  g.fillStyle = '#6e655b';
  g.font = '500 20px Inter, sans-serif';
  g.fillText('Circled: open for a first call', 36, h - 24);
};

export const drawBoard: Draw = (g, w, h) => {
  const r = seeded(5);
  const colors = ['#f7e27a', '#f59ab5', '#a8e08f', '#8fd0f0', '#f7b36b'];
  g.fillStyle = '#e9ecee'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d5dadd'; g.fillRect(0, h - 40, w, 40);
  Object.keys(NOTES).forEach((col, i) => {
    const x = 40 + i * 250;
    g.fillStyle = '#2b2b2b';
    g.font = '700 34px "Inter Tight", sans-serif';
    g.fillText(col, x + 10, 70);
    NOTES[col].forEach((n, j) => {
      g.save();
      g.translate(x + 105, 200 + j * 210);
      g.rotate((r() - 0.5) * 0.12);
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(-92, -82, 190, 180);
      g.fillStyle = colors[(i + j * 2) % 5]; g.fillRect(-96, -88, 190, 180);
      g.fillStyle = '#2a2622';
      g.font = '600 36px Caveat, cursive';
      wrapText(g, n, -80, -30, 160, 38);
      g.restore();
    });
  });
  g.fillStyle = '#2f8f9a'; g.beginPath(); g.arc(w - 60, h - 70, 14, 0, 7); g.fill();
  g.fillStyle = '#c9473a'; g.beginPath(); g.arc(w - 100, h - 70, 14, 0, 7); g.fill();
};

export const drawFloor: Draw = (g, w, h) => {
  const r = seeded(21);
  const rows = 8, rh = h / rows;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 300;
    while (x < w) {
      const len = 260 + r() * 260;
      const l = 30 + r() * 8;
      g.fillStyle = `hsl(26, ${32 + r() * 10}%, ${l}%)`;
      g.fillRect(x, i * rh, len, rh);
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = `rgba(40,22,10,${0.06 + r() * 0.08})`;
        g.lineWidth = 1 + r() * 2;
        const yy = i * rh + r() * rh;
        g.beginPath(); g.moveTo(x, yy); g.lineTo(x + len, yy + (r() - 0.5) * 6); g.stroke();
      }
      g.fillStyle = 'rgba(20,10,5,.55)';
      g.fillRect(x, i * rh, 3, rh);
      x += len;
    }
    g.fillStyle = 'rgba(20,10,5,.6)';
    g.fillRect(0, i * rh, w, 3);
  }
};

export const drawRug: Draw = (g, w, h) => {
  g.fillStyle = '#efe6d8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#b4553a';
  g.fillRect(28, 28, w - 56, h - 56);
  g.fillStyle = '#efe6d8';
  g.fillRect(52, 52, w - 104, h - 104);
  g.fillStyle = '#2f3a4a';
  g.fillRect(70, 70, w - 140, h - 140);
  const cols = ['#b4553a', '#e0a64a', '#efe6d8'];
  const n = 7, cw = (w - 140) / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++) {
      const cx = 70 + cw * (i + 0.5), cy = 70 + ((h - 140) / 4) * (j + 0.5), s = Math.min(cw, (h - 140) / 4) * 0.36;
      g.fillStyle = cols[(i + j) % 3];
      g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s, cy); g.closePath(); g.fill();
    }
  // fibre noise
  const r = seeded(9);
  for (let i = 0; i < 4000; i++) {
    g.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
    g.fillRect(r() * w, r() * h, 2, 2);
  }
};

export const drawSketchbook: Draw = (g, w, h) => {
  g.fillStyle = '#f6f1e7';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.12)';
  g.fillRect(w / 2 - 2, 0, 4, h);
  g.strokeStyle = '#3b3631';
  g.lineWidth = 3;
  // left page: wireframe of a phone screen
  g.strokeRect(70, 40, 150, 260);
  g.strokeRect(90, 70, 110, 70);
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(90, 165 + i * 24); g.lineTo(200 - i * 15, 165 + i * 24); g.stroke(); }
  g.strokeRect(90, 260, 110, 24);
  // right page: layout thumbnails and arrows
  for (let i = 0; i < 3; i++) { g.strokeRect(w / 2 + 40 + i * 100, 50, 80, 110); g.beginPath(); g.moveTo(w / 2 + 48 + i * 100, 70); g.lineTo(w / 2 + 110 + i * 100, 70); g.stroke(); }
  g.strokeStyle = '#e0782f';
  g.beginPath(); g.ellipse(w / 2 + 180, 105, 52, 70, 0, 0, 7); g.stroke();
  g.fillStyle = '#3b3631';
  g.font = '600 34px Caveat, cursive';
  g.fillText('this one!', w / 2 + 150, 220);
  g.fillText('nav → bottom bar?', w / 2 + 50, 280);
};

/* ---------- About pinboard pieces ---------- */

/** Portrait polaroid of you, with a handwritten caption. */
export const drawPhoto = (img: HTMLImageElement | null): Draw => (g, w, h) => {
  g.fillStyle = '#f7f4ee';
  g.fillRect(0, 0, w, h);
  const pad = w * 0.07, iw = w - pad * 2, ih = h * 0.74;
  if (img) cover(g, img, pad, pad, iw, ih);
  else {
    g.fillStyle = '#2b2825';
    g.fillRect(pad, pad, iw, ih);
    g.fillStyle = '#ffd84a';
    g.font = `700 ${Math.round(w * 0.3)}px Tektur, sans-serif`;
    const initials = OWNER.name.split(' ').map((s) => s[0]).join('');
    g.fillText(initials, pad + iw / 2 - g.measureText(initials).width / 2, pad + ih / 2 + w * 0.1);
  }
  g.fillStyle = '#2a2622';
  g.font = `600 ${Math.round(w * 0.11)}px Caveat, cursive`;
  g.fillText(ABOUT.photoCaption, pad + 6, h - pad * 1.3);
};

/** Typed index card with your name and role. */
export const drawNameCard: Draw = (g, w, h) => {
  g.fillStyle = '#fbfaf6';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(70,120,190,.35)';
  g.lineWidth = 2;
  for (let y = h * 0.42; y < h; y += h * 0.15) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = 'rgba(200,70,70,.45)';
  g.beginPath(); g.moveTo(w * 0.07, 0); g.lineTo(w * 0.07, h); g.stroke();
  g.fillStyle = '#1b1a19';
  let size = Math.round(h * 0.2);
  g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`;
  while (g.measureText(OWNER.name).width > w * 0.84 && size > 12) { size -= 2; g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`; }
  g.fillText(OWNER.name, w * 0.11, h * 0.32);
  g.fillStyle = '#4a443e';
  g.font = `500 ${Math.round(h * 0.095)}px Inter, sans-serif`;
  wrapText(g, OWNER.role, w * 0.11, h * 0.55, w * 0.84, h * 0.15);
  g.fillStyle = '#ffd84a';
  g.fillRect(w * 0.11, h * 0.82, w * 0.18, h * 0.04);
};

/** Square sticky note with handwriting. */
export const drawSticky = (text: string, color = '#ffd84a'): Draw => (g, w, h) => {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, h * 0.8, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,.08)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#2a2622';
  g.font = `600 ${Math.round(w * 0.15)}px Caveat, cursive`;
  wrapText(g, text, w * 0.1, h * 0.27, w * 0.82, w * 0.155);
};

/** Paper tag with a punched hole, for a skill. */
export const drawTag = (label: string, kraft: boolean): Draw => (g, w, h) => {
  g.fillStyle = kraft ? '#c9a57a' : '#f4efe6';
  g.beginPath();
  g.moveTo(h * 0.35, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(h * 0.35, h); g.lineTo(0, h * 0.5); g.closePath();
  g.fill();
  g.fillStyle = '#7d6a55';
  g.beginPath(); g.arc(h * 0.38, h * 0.5, h * 0.09, 0, 7); g.fill();
  g.fillStyle = '#2a2622';
  let size = Math.round(h * 0.42);
  g.font = `600 ${size}px Inter, sans-serif`;
  while (g.measureText(label).width > w - h * 0.75 && size > 10) { size -= 1; g.font = `600 ${size}px Inter, sans-serif`; }
  g.fillText(label, h * 0.6, h * 0.5 + size * 0.36);
};

/** Strip of colour chips with their hex codes. */
export const drawSwatches: Draw = (g, w, h) => {
  g.fillStyle = '#fbfaf6';
  g.fillRect(0, 0, w, h);
  const n = ABOUT.palette.length, cw = (w - 16) / n;
  ABOUT.palette.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(8 + i * cw + 3, 8, cw - 6, h * 0.62);
    g.fillStyle = '#4a443e';
    g.font = `500 ${Math.round(h * 0.17)}px Inter, sans-serif`;
    g.fillText(c.toUpperCase(), 8 + i * cw + 6, h - 10);
  });
};

/** Round die-cut sticker with a brand mark (or the skill written out if there's no mark). */
export const drawSticker = (label: string, icon: { path: string; hex: string } | null): Draw => (g, w, h) => {
  const r = Math.min(w, h) / 2 - 6;
  g.clearRect(0, 0, w, h);
  // white die-cut border with a soft edge
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.beginPath(); g.arc(w / 2 + 2, h / 2 + 3, r, 0, 7); g.fill();
  g.fillStyle = '#fbfaf6';
  g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.fill();
  g.fillStyle = '#f1ede4';
  g.beginPath(); g.arc(w / 2, h / 2, r * 0.86, 0, 7); g.fill();
  if (icon) {
    const s = (r * 1.05) / 24;
    g.save();
    g.translate(w / 2 - 12 * s, h / 2 - 12 * s);
    g.scale(s, s);
    g.fillStyle = '#' + icon.hex;
    g.fill(new Path2D(icon.path));
    g.restore();
  } else {
    g.fillStyle = '#2a2622';
    let size = Math.round(r * 0.42);
    g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`;
    while (g.measureText(label).width > r * 1.6 && size > 10) { size -= 1; g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`; }
    g.fillText(label, w / 2 - g.measureText(label).width / 2, h / 2 + size * 0.36);
  }
};

const host = (url: string) => { try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; } };

/** Browser-style "loading the live preview" animation for the monitor. t = seconds since loading began. */
export const drawLoading = (p: Project, t: number, blocked: boolean): Draw => (g, w, h) => {
  g.fillStyle = '#f4f1ec';
  g.fillRect(0, 0, w, h);
  // browser chrome
  g.fillStyle = '#e3ddd4';
  g.fillRect(0, 0, w, 46);
  ['#ec6a5e', '#f4bf4f', '#61c554'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(24 + i * 22, 23, 7, 0, 7); g.fill(); });
  g.fillStyle = '#fbfaf6';
  g.beginPath(); g.roundRect(110, 10, w - 220, 26, 13); g.fill();
  g.fillStyle = '#6e655b';
  g.font = '500 15px Inter, sans-serif';
  const url = host(p.url);
  const shown = blocked ? url : url.slice(0, Math.min(url.length, Math.floor(t * 28)));
  g.fillText(shown + (t % 1 < 0.5 && shown.length < url.length ? '|' : ''), 130, 28);
  // progress bar: eases toward 90% and waits for the page
  const prog = blocked ? 0 : 1 - Math.exp(-t * 0.9);
  g.fillStyle = p.color;
  g.fillRect(0, 44, w * 0.9 * prog, 3);
  // skeleton page with a moving shimmer
  const sh = ((t * 0.7) % 1.6) - 0.3;
  const grad = g.createLinearGradient(w * sh - 200, 0, w * sh + 200, 0);
  grad.addColorStop(0, '#e6e0d7'); grad.addColorStop(0.5, '#f3efe8'); grad.addColorStop(1, '#e6e0d7');
  const blocks: [number, number, number, number][] = [
    [40, 80, w - 80, 40], [40, 150, 420, 34], [40, 196, 360, 18], [40, 224, 300, 18],
    [40, 272, 150, 44], [w - 470, 150, 430, 250], [40, 360, 200, 16], [40, 386, 260, 16], [40, 412, 220, 16],
  ];
  g.fillStyle = grad;
  blocks.forEach(([x, y, bw, bh]) => { g.beginPath(); g.roundRect(x, y, bw, bh, 8); g.fill(); });
  // centre badge: spinner + message
  const cx = w / 2, cy = h / 2 + 10;
  g.fillStyle = 'rgba(27,26,25,.86)';
  g.beginPath(); g.roundRect(cx - 190, cy - 54, 380, 108, 18); g.fill();
  if (!blocked) {
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 6;
    g.beginPath(); g.arc(cx - 135, cy, 22, 0, 7); g.stroke();
    g.strokeStyle = '#ffd84a';
    g.beginPath(); g.arc(cx - 135, cy, 22, t * 5, t * 5 + 1.7); g.stroke();
  }
  g.fillStyle = '#fff';
  g.font = '700 22px Tektur, "Inter Tight", sans-serif';
  const title = p.title.length > 22 ? p.title.slice(0, 21) + '…' : p.title;
  g.fillText(title, blocked ? cx - 160 : cx - 95, cy - 6);
  g.fillStyle = 'rgba(255,255,255,.7)';
  g.font = '500 16px Inter, sans-serif';
  const msg = blocked ? 'Preview not available here. Open it full size.'
    : t > 10 ? 'Taking a while. You can open it full size.'
    : 'Loading live preview' + '.'.repeat(1 + (Math.floor(t * 2.5) % 3));
  g.fillText(msg, blocked ? cx - 160 : cx - 95, cy + 22);
};

/** What the monitor shows outside the Work view: a calm "screensaver" for the current project. */
export const drawIdle = (p: Project, t: number): Draw => (g, w, h) => {
  g.fillStyle = '#16181b';
  g.fillRect(0, 0, w, h);
  // slow drifting colour glow in the project's colour
  const x = w * (0.5 + 0.3 * Math.sin(t * 0.25)), y = h * (0.5 + 0.25 * Math.cos(t * 0.19));
  const grad = g.createRadialGradient(x, y, 10, x, y, w * 0.55);
  grad.addColorStop(0, p.color); grad.addColorStop(1, 'rgba(22,24,27,0)');
  g.globalAlpha = 0.55; g.fillStyle = grad; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,.6)';
  g.font = '500 20px Inter, sans-serif';
  g.fillText('Selected work', 56, 92);
  g.fillStyle = '#fff';
  g.font = '700 58px Tektur, "Inter Tight", sans-serif';
  const y2 = wrapText(g, p.title, 56, 170, w - 140, 62);
  g.fillStyle = 'rgba(255,255,255,.75)';
  g.font = '500 20px Inter, sans-serif';
  g.fillText(p.tags.join('  ·  '), 56, y2 + 46);
  g.fillStyle = '#ffd84a';
  g.font = '600 20px Inter, sans-serif';
  g.fillText('Click the screen to open the live preview', 56, h - 56);
  if (t % 1.2 < 0.7) g.fillRect(56 + g.measureText('Click the screen to open the live preview').width + 8, h - 74, 10, 22);
};

/** Wall clock face (the hands are separate meshes). */
export const drawClockFace: Draw = (g, w, h) => {
  const cx = w / 2, cy = h / 2, r = w / 2;
  g.fillStyle = '#f7f3ec';
  g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    g.strokeStyle = big ? '#1b1a19' : '#9a9087';
    g.lineWidth = big ? 9 : 3;
    g.beginPath();
    g.moveTo(cx + Math.sin(a) * r * (big ? 0.8 : 0.86), cy - Math.cos(a) * r * (big ? 0.8 : 0.86));
    g.lineTo(cx + Math.sin(a) * r * 0.93, cy - Math.cos(a) * r * 0.93);
    g.stroke();
  }
  g.fillStyle = '#1b1a19';
  g.font = '700 46px Tektur, "Inter Tight", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  [['12', 0], ['3', 3], ['6', 6], ['9', 9]].forEach(([n, k]) => {
    const a = ((k as number) / 12) * Math.PI * 2;
    g.fillText(n as string, cx + Math.sin(a) * r * 0.62, cy - Math.cos(a) * r * 0.62 + 3);
  });
  g.fillStyle = '#b8a998';
  g.font = '600 22px Inter, sans-serif';
  g.fillText('play the day', cx, cy + r * 0.34);
  g.textAlign = 'start'; g.textBaseline = 'alphabetic';
};

/** Opening: the monitor types the name and role while the lights come up. t = seconds into the intro. */
export const drawIntro = (t: number): Draw => (g, w, h) => {
  g.fillStyle = '#121315';
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * 0.3, h * 0.5, 10, w * 0.3, h * 0.5, w * 0.6);
  glow.addColorStop(0, 'rgba(255,216,74,.14)'); glow.addColorStop(1, 'rgba(18,19,21,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  const name = OWNER.name, role = OWNER.role;
  const n = Math.max(0, Math.min(name.length, Math.floor((t - 0.4) * 16)));
  const m = Math.max(0, Math.min(role.length, Math.floor((t - 0.4 - name.length / 16 - 0.25) * 30)));
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.font = '500 22px Inter, sans-serif';
  g.fillText('> hello, world', 64, 120);
  g.fillStyle = '#fff';
  let size = 76;
  g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`;
  while (g.measureText(name).width > w - 128 && size > 30) { size -= 2; g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`; }
  g.fillText(name.slice(0, n), 64, 230);
  g.fillStyle = '#ffd84a';
  g.font = '500 28px Inter, sans-serif';
  g.fillText(role.slice(0, m), 66, 290);
  const typing = n < name.length;
  const cx = 64 + (typing ? (g.font = `700 ${size}px Tektur, "Inter Tight", sans-serif`, g.measureText(name.slice(0, n)).width) : (g.font = '500 28px Inter, sans-serif', g.measureText(role.slice(0, m)).width + 2));
  if (t % 0.8 < 0.5) { g.fillStyle = '#ffd84a'; g.fillRect(cx + 6, typing ? 170 : 262, typing ? 14 : 10, typing ? 66 : 36); }
};
