// Everything you'd edit to make the site yours lives in this file.
// The 3D scene and the side panel both read from here.

export const OWNER = {
  name: 'Rachael Akinfoyewa',
  firstName: 'Rachael',
  role: 'Design engineer & UI/UX designer',
  posterLines: ['Design engineer', 'UI/UX & graphic design'],
  email: 'iakinfoyewa@gmail.com',
  phone: '0703-285-2355',
  phoneHref: 'tel:+2347032852355',
  github: { label: '@Rachael-debug', href: 'https://github.com/Rachael-debug' },
  linkedin: { label: '@rachael-akinfoyewa', href: 'https://www.linkedin.com/in/rachael-akinfoyewa/' },
  resume: '/Rachael Akinfoyewa - Design Engineer Resume.pdf',
  /** Your photo on the About pinboard. For launch, copy it to public/ and point here, e.g. '/me.jpg'. */
  photo: '/profile-pic.jpg',
  contactText: "I'd love to hear about your venture and talk about working together.",
};

export type ViewId = 'overview' | 'work' | 'about' | 'process' | 'contact';
type V3 = [number, number, number];

// Camera stops. p = camera position, t = point it looks at,
// s = extra sideways shift on wide screens so the object clears the panel.
export const VIEWS: Record<ViewId, { p: V3; t: V3; s: V3; label: string }> = {
  // Studio: stand in the middle of the room facing the desk; drag to look all the way round
  overview: { p: [-1.3, 1.6, 2.6], t: [-0.94, 1.5, 1.67], s: [0, 0, 0], label: 'Studio' },
  work: { p: [-0.3, 1.17, 1.6], t: [-0.3, 1.15, 0.2], s: [-0.32, 0, 0], label: 'Work' },
  about: { p: [0.12, 1.93, 1.75], t: [0.12, 1.93, 0], s: [-0.36, 0, 0], label: 'About' },
  process: { p: [-2.6, 2.0, 2.65], t: [-2.6, 1.95, 0], s: [-0.45, 0, 0], label: 'Process' },
  contact: { p: [0.42, 1.3, 1.25], t: [1.6, 1.28, 1.25], s: [0, 0, -0.24], label: 'Contact' },
};
export const VIEW_ORDER: ViewId[] = ['overview', 'work', 'about', 'process', 'contact'];

export type Project = {
  title: string;
  meta: string;
  text: string;
  tags: string[];
  color: string;
  url: string;
  /** Screenshot. These point at your current site; for launch, copy them into public/projects/ (see README). */
  image?: string;
  /** Show the live site inside the monitor in the Work view. Set false for a site that blocks embedding. */
  embed?: boolean;
};

const SHOTS = '/website-images/';

// Your projects from builtbyiyanu.vercel.app. The one-line descriptions are drafts: rewrite them in your own words.
export const PROJECTS: Project[] = [
   {
    title: 'Green Emerald Educational Services',
    meta: 'Website with CMS',
    text: "The live site for Green Emerald's books, with content managed in Sanity CMS so it can be updated without touching code.",
    tags: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Sanity CMS', 'UI/UX'],
    color: '#1f7a55',
    url: 'https://www.emeraldbooksng.com/',
    image: SHOTS + 'emeraldbooks.png',
  },
   {
    title: 'Omahray Portfolio',
    meta: 'Portfolio website',
    text: "The live site for Green Emerald's books, with content managed in Sanity CMS so it can be updated without touching code.",
    tags: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'UI/UX', 'GSAP'],
    color: '#1f7a55',
    url: 'https://omahray.vercel.app/',
    image: SHOTS + 'omahray.png',
  },
  {
    title: 'LafiaMoms',
    meta: 'Website · UI/UX and front end',
    text: 'Designed and built the LafiaMoms website, from the interface design through to a responsive React build.',
    tags: ['React', 'TypeScript', 'Tailwind', 'UI/UX'],
    color: '#c2557a',
    url: 'https://www.lafiamoms.com/',
    image: SHOTS + 'lafiamoms.png',
  },
  {
    title: 'Planly',
    meta: 'Website · UI/UX and front end',
    text: 'Designed and built the Planly website, from the interface design through to a responsive React build.',
    tags: ['React', 'TypeScript', 'Tailwind', 'UI/UX', 'GSAP', 'Three.js'],
    color: '#c2557a',
    url: 'https://www.planlyhq.com/',
    image: SHOTS + 'planly.png',
  },
 
  {
    title: 'Health Assur',
    meta: 'Wordpress Website',
    text: 'A map-based app for finding places, built on Mapbox GL with React and TypeScript.',
    tags: ['WordPress', 'UI/UX', 'Slice WP', 'Credo integration', 'Elementor'],
    color: '#2f5d8a',
    url: 'https://healthassur.com/',
    image: SHOTS + '/healthassur.png',
  },
  // {
  //   title: 'Location Finder',
  //   meta: 'Web app · Maps',
  //   text: 'A map-based app for finding places, built on Mapbox GL with React and TypeScript.',
  //   tags: ['React', 'TypeScript', 'Mapbox GL'],
  //   color: '#2f5d8a',
  //   url: 'https://location-finder-wine-five.vercel.app/',
  //   image: SHOTS + 'locationfinder-9bdac2cb.png',
  // },
  {
    title: 'Owl Website',
    meta: 'Website · UI/UX and front end',
    text: 'A landing site designed in-house and built in React, from layout to responsive details.',
    tags: ['UI/UX', 'HTML/CSS', 'React'],
    color: '#6b4f2a',
    url: 'https://owl-mocha.vercel.app/',
    image: SHOTS + 'owl-c3aee1ed.png',
  },
  {
    title: 'Space Tourism Website',
    meta: 'Multi-page website',
    text: 'A multi-page space tourism site built with plain HTML, CSS and JavaScript.',
    tags: ['HTML', 'CSS', 'JavaScript'],
    color: '#1b2240',
    url: 'https://space-tourism-website-tau-three.vercel.app/',
    image: SHOTS + 'space-tourism-f7b0525c.png',
  },
  // {
  //   title: 'Green Emerald Website',
  //   meta: 'Website · UI/UX and front end',
  //   text: 'An earlier website for Green Emerald, designed and built with HTML, CSS and JavaScript.',
  //   tags: ['UI/UX', 'HTML/CSS', 'JavaScript'],
  //   color: '#2e6b3f',
  //   url: 'https://emerald-publishers.vercel.app/',
  //   image: SHOTS + 'green-emerald-0b65e427.png',
  // },
  // {
  //   title: 'Investment Calculator',
  //   meta: 'Web app',
  //   text: 'A React calculator that projects how an investment grows over time.',
  //   tags: ['React', 'HTML/CSS', 'JavaScript'],
  //   color: '#2a6f73',
  //   url: 'https://investment-calculator-seven-indol.vercel.app/',
  //   image: SHOTS + 'investment-calculator-111f6529.png',
  // },
  // {
  //   title: 'Tic-Tac-Toe',
  //   meta: 'Game',
  //   text: 'The classic game, built in React.',
  //   tags: ['React', 'HTML/CSS', 'JavaScript'],
  //   color: '#7a3e8c',
  //   url: 'https://tic-tac-toe-zeta-azure-39.vercel.app/',
  //   image: SHOTS + 'tic-tac-toe-8f5fe2c4.png',
  // },
  // {
  //   title: 'My Todolist',
  //   meta: 'Web app · UI/UX and front end',
  //   text: 'A to-do list app, designed and built in React.',
  //   tags: ['UI/UX', 'React', 'HTML/CSS'],
  //   color: '#b5762a',
  //   url: 'https://my-todolist-10.vercel.app/',
  //   image: SHOTS + 'my-todolist-800ac562.jpg',
  // },
];

/** Which projects hang as photos on the string lights (indexes into PROJECTS). */
export const POLAROIDS = [0, 1, 2, 3, 4];

export const PROCESS = [
  { step: 'Listen', text: 'Understand the venture, the people using it and what success looks like.' },
  { step: 'Design', text: 'Flows and screens in Figma, with the visual language worked out early.' },
  { step: 'Build', text: 'React, TypeScript and Tailwind, responsive from the first commit.' },
  { step: 'Test', text: 'Real devices and real people, then fix what trips them up.' },
  { step: 'Ship', text: 'Deploy on Vercel, hand over the CMS, and keep an eye on it after launch.' },
];

// Sticky notes on the board, one column per process step.
export const NOTES: Record<string, string[]> = {
  Listen: ['Who uses it?', 'What does success look like?'],
  Design: ['Moodboard', 'Figma flows', 'Type + colour'],
  Build: ['React + TS', 'Mobile first', 'Tailwind tokens'],
  Test: ['Phones, not just Chrome', 'Fix the trips'],
  Ship: ['Vercel', 'CMS handover'],
};

export const ABOUT = {
  heading: `Hi, I'm ${OWNER.firstName}`,
  text: "I'm a Design engineer who started in graphic design and UI/UX. I build in Next.js, TypeScript and Tailwind CSS, and I care as much about how a page feels as how it's coded: user-friendly design, responsive builds, sharp details.",
  // Pinned as paper tags on the board, and listed in the panel.
  skills: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Sanity CMS', 'Figma', 'Illustrator', 'Photoshop', 'Git & GitHub'],
  // The handwritten sticky note on the board.
  note: 'Started in graphic design. Now I build what I design.',
  // Caption under your photo.
  photoCaption: "that's me!",
  footnote: 'Design engineer, UI/UX designer and graphic designer.',
};

// Wall calendar decoration. month is 0-based (11 = December). Circle the days you're free for calls.
export const CALENDAR = {
  year: 2026,
  month: 11,
  open: [8, 10, 15, 17, 22],
  busy: [3, 4, 11, 18, 24, 25, 31],
};
