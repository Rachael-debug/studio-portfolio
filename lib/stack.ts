// Brand marks for the skill stickers on the About pinboard, from Simple Icons (simple-icons.org).
// Each is a 24x24 SVG path plus the brand colour. Skills without an entry get a written sticker.
// Adobe asked icon libraries to remove its logos, so Photoshop and Illustrator are written out.
import { siFigma, siGit, siReact, siSanity, siTailwindcss, siTypescript, siGithub, siNextdotjs, siJavascript, siHtml5, siCss } from 'simple-icons';

export type StackIcon = { path: string; hex: string };

const ICONS: Record<string, StackIcon> = {
  react: siReact,
  typescript: siTypescript,
  'tailwind css': siTailwindcss,
  tailwind: siTailwindcss,
  'sanity cms': siSanity,
  sanity: siSanity,
  figma: siFigma,
  git: siGit,
  'git & github': siGit,
  github: siGithub,
  'next.js': siNextdotjs,
  javascript: siJavascript,
  html: siHtml5,
  css: siCss,
};

export const stackIcon = (skill: string): StackIcon | null => ICONS[skill.trim().toLowerCase()] ?? null;
