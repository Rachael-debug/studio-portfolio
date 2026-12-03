// Time-of-day lighting. The room's light is baked in Blender in four moods
// (blender/build_studio.py PRESETS); the site blends between the two that surround the current hour.

export const PRESETS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type Preset = (typeof PRESETS)[number];

export const PRESET_LABEL: Record<Preset, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Sunset',
  night: 'Night',
};

// Which mood holds at which local hour. Between two stops the moods cross-fade.
const STOPS: [number, Preset][] = [
  [0, 'night'],
  [5, 'night'],
  [7, 'morning'],
  [10.5, 'morning'],
  [13, 'afternoon'],
  [16.5, 'afternoon'],
  [18.2, 'evening'],
  [19.2, 'evening'],
  [20.5, 'night'],
  [24, 'night'],
];

/** The two moods around `hour` (0–24) and how far to blend from a to b (0–1). */
export function moodAt(hour: number): { a: Preset; b: Preset; t: number } {
  const h = ((hour % 24) + 24) % 24;
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [h0, a] = STOPS[i];
    const [h1, b] = STOPS[i + 1];
    if (h >= h0 && h <= h1) {
      const x = h1 === h0 ? 0 : (h - h0) / (h1 - h0);
      return { a, b, t: x * x * (3 - 2 * x) };
    }
  }
  return { a: 'night', b: 'night', t: 0 };
}

/** The mood you'd call it at this hour (for the label). */
export const moodName = (hour: number) => {
  const { a, b, t } = moodAt(hour);
  return PRESET_LABEL[t < 0.5 ? a : b];
};

// Settings for the parts that are lit live in the browser (plants, paper, bulbs), per mood.
type Rgb = [number, number, number];
type LiveLight = {
  bg: Rgb;        // scene background
  sky: Rgb;       // hemisphere light (plants)
  skyI: number;
  sun: Rgb;       // directional light (plants)
  sunI: number;
  paper: Rgb;     // multiplier for the paper, prints and photos drawn over the baked room
  bulbs: number;  // string-light bulbs: 0 off, 1 on
};

const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;

const LIVE: Record<Preset, LiveLight> = {
  morning: { bg: hex('#2a2a2c'), sky: hex('#e8efff'), skyI: 1.3, sun: hex('#fff2e0'), sunI: 2.2, paper: [1.06, 1.07, 1.1], bulbs: 0 },
  afternoon: { bg: hex('#241f1b'), sky: hex('#ffe9d2'), skyI: 1.1, sun: hex('#ffc98f'), sunI: 2.2, paper: [1, 1, 1], bulbs: 1 },
  evening: { bg: hex('#21160f'), sky: hex('#ffcaa0'), skyI: 0.8, sun: hex('#ff8a45'), sunI: 1.8, paper: [0.96, 0.82, 0.72], bulbs: 1 },
  night: { bg: hex('#120f10'), sky: hex('#8090c0'), skyI: 0.35, sun: hex('#9fb6ff'), sunI: 0.4, paper: [0.47, 0.43, 0.43], bulbs: 1 },
};

const lerp = (x: number, y: number, t: number) => x + (y - x) * t;
const lerp3 = (x: Rgb, y: Rgb, t: number): Rgb => [lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)];

export type Lighting = LiveLight & { hour: number; a: Preset; b: Preset; t: number; label: string };

export function lightingAt(hour: number): Lighting {
  const { a, b, t } = moodAt(hour);
  const A = LIVE[a], B = LIVE[b];
  return {
    hour, a, b, t, label: moodName(hour),
    bg: lerp3(A.bg, B.bg, t),
    sky: lerp3(A.sky, B.sky, t),
    skyI: lerp(A.skyI, B.skyI, t),
    sun: lerp3(A.sun, B.sun, t),
    sunI: lerp(A.sunI, B.sunI, t),
    paper: lerp3(A.paper, B.paper, t),
    bulbs: lerp(A.bulbs, B.bulbs, t),
  };
}

/** Local time as a decimal hour, e.g. 18.5 for 6:30 pm. */
export const localHour = (d = new Date()) => d.getHours() + d.getMinutes() / 60;

export const formatHour = (h: number) => {
  const hh = Math.floor(h) % 24, mm = Math.round((h - Math.floor(h)) * 60) % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};
