'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ABOUT, OWNER, PROCESS, PROJECTS, VIEWS, VIEW_ORDER, type ViewId } from '@/lib/content';
import { formatHour, lightingAt, localHour } from '@/lib/lighting';
import { useProgress } from '@react-three/drei';
import { sound, soundPref } from '@/lib/sound';
import Phone, { PhoneCall, PhoneIcon } from 'lucide-react'

// WebGL only runs in the browser, so the scene skips server rendering.
const Studio = dynamic(() => import('./scene/Studio'), {
  ssr: false,
  loading: () => <div className="load">Setting up the studio…</div>,
});

const isView = (v: string): v is ViewId => v in VIEWS;

export default function Portfolio() {
  const [view, setView] = useState<ViewId>('overview');
  const [project, setProject] = useState(0);
  const [hover, setHoverState] = useState<string | null>(null);
  const setHover = useCallback((label: string | null) => { if (label) sound?.hover(); setHoverState(label); }, []);
  const [soundOn, setSoundOn] = useState(false);
  // Studio look-around: show a reset button once the visitor has turned, and bump resetTick to glide back
  const [turned, setTurned] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const onTurn = useCallback(() => setTurned(true), []);
  // phone header menu, and the collapsible time control
  const [menuOpen, setMenuOpen] = useState(false);
  const [clockOpen, setClockOpen] = useState(false);
  const clockRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // tap anywhere else to close the menu or the time control
    const close = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('header')) setMenuOpen(false);
      if (clockRef.current && !clockRef.current.contains(t)) setClockOpen(false);
    };
    addEventListener('pointerdown', close);
    return () => removeEventListener('pointerdown', close);
  }, []);
  const resetView = useCallback(() => { sound?.whoosh(1.2); setTurned(false); setResetTick((n) => n + 1); }, []);
  const [canEnter, setCanEnter] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [copied, setCopied] = useState('Copy email');
  const tipRef = useRef<HTMLDivElement>(null);
  // Lighting follows the visitor's local time; the slider overrides it until "Live" is pressed.
  const [clock, setClock] = useState(15);
  const [override, setOverride] = useState<number | null>(null);
  useEffect(() => {
    setClock(localHour());
    const id = setInterval(() => setClock(localHour()), 60_000);
    return () => clearInterval(id);
  }, []);
  const hour = override ?? clock;
  const light = useMemo(() => lightingAt(hour), [hour]);

  // ---- Opening sequence: loader -> lights flicker on while the name types -> camera glides out -> UI in
  const INTRO_LENGTH = 5.4; // seconds; matches INTRO_HOLD + INTRO_GLIDE in CameraRig
  const [phase, setPhase] = useState<'loading' | 'intro' | 'ready'>('loading');
  const [introStart, setIntroStart] = useState(0);
  const { active, progress } = useProgress();
  const mountedAt = useRef(0);
  useEffect(() => { mountedAt.current = performance.now(); }, []);
  useEffect(() => {
    if (phase !== 'loading') return;
    // start once everything has loaded and stayed loaded for a moment (or after 6 s whatever happens)
    const done = !active && (progress >= 100 || performance.now() - mountedAt.current > 6000);
    const id = setTimeout(() => {
      if (!done) return;
      const skip = location.hash.length > 1 || matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (skip) { setPhase('ready'); return; }
      setCanEnter(true); // show "Enter with sound" / "Enter quietly"
    }, 450);
    const fallback = setTimeout(() => setPhase((p) => (p === 'loading' ? 'ready' : p)), 15000);
    return () => { clearTimeout(id); clearTimeout(fallback); };
  }, [phase, active, progress]);
  useEffect(() => {
    if (phase !== 'intro') return;
    const id = setTimeout(() => setPhase('ready'), INTRO_LENGTH * 1000);
    return () => clearTimeout(id);
  }, [phase]);

  // ---- Sound
  const enter = useCallback(async (withSound: boolean) => {
    soundPref.set(withSound);
    if (withSound) { await sound.enable(); setSoundOn(true); }
    setIntroStart(performance.now() / 1000);
    setPhase('intro');
    // sounds timed to the opening: lights buzz on, keys for the name and role, whoosh as the camera glides out
    sound.lightsOn();
    sound.typing(OWNER.name.length, 16, 0.4);
    sound.typing(OWNER.role.length, 30, 0.4 + OWNER.name.length / 16 + 0.25);
    setTimeout(() => sound.whoosh(3.2), 1900);
  }, []);
  const toggleSound = useCallback(async () => {
    if (sound.on) { sound.disable(); setSoundOn(false); soundPref.set(false); }
    else { await sound.enable(); setSoundOn(true); soundPref.set(true); }
  }, []);
  // someone who chose sound before, arriving on a deep link: start it on their first click
  useEffect(() => {
    if (soundPref.get() !== true) return;
    const first = async () => { if (!sound.on) { await sound.enable(); setSoundOn(true); } };
    addEventListener('pointerdown', first, { once: true });
    return () => removeEventListener('pointerdown', first);
  }, []);
  // a click for every button and link
  useEffect(() => {
    const onDown = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button, a, input')) sound.click(); };
    addEventListener('pointerdown', onDown);
    return () => removeEventListener('pointerdown', onDown);
  }, []);
  // pinboard pieces pop on when About opens (matches the animation timing in Overlays.tsx)
  useEffect(() => { if (view === 'about' && phase === 'ready') sound.pops(12, 0.35, 0.07); }, [view, phase]);
  // birds by day, crickets by night
  useEffect(() => {
    const birds = { morning: 1, afternoon: 0.5, evening: 0.15, night: 0 };
    const crickets = { morning: 0, afternoon: 0, evening: 0.6, night: 1 };
    const mix = (m: Record<string, number>) => m[light.a] + (m[light.b] - m[light.a]) * light.t;
    sound?.setAmbience({ birds: mix(birds), crickets: mix(crickets) });
  }, [light]);

  // ---- "Play the day": run the lighting through 24 hours in a few seconds, then back to live time
  const lapse = useRef<number | null>(null);
  const playDay = useCallback(() => {
    if (lapse.current) cancelAnimationFrame(lapse.current);
    const start = performance.now(), base = override ?? localHour(), LEN = 9000;
    sound.timeLapse(LEN / 1000);
    let last = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / LEN);
      if (now - last > 33 || k === 1) {
        last = now;
        const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
        setOverride((base + 24 * e) % 24);
      }
      if (k < 1) lapse.current = requestAnimationFrame(tick);
      else { lapse.current = null; setOverride(null); }
    };
    lapse.current = requestAnimationFrame(tick);
  }, [override]);
  useEffect(() => () => { if (lapse.current) cancelAnimationFrame(lapse.current); }, []);

  const viewRef = useRef<ViewId>('overview');
  const go = useCallback((v: ViewId) => {
    if (v !== viewRef.current) sound?.whoosh(1.5);
    if (v !== 'overview') setTurned(false);
    viewRef.current = v;
    setView(v);
    const hash = v === 'overview' ? '' : '#' + v;
    if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
  }, []);

  // Deep links: /#work, /#contact, ...
  useEffect(() => {
    const sync = () => { const h = location.hash.slice(1); const v = isView(h) ? h : 'overview'; viewRef.current = v; setView(v); };
    sync();
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);

  // Canvas textures need the web fonts before they draw text.
  useEffect(() => {
    Promise.all(['700 40px Tektur', '700 40px "Inter Tight"', '500 20px "Inter Tight"', '600 30px Caveat', '400 20px Inter'].map((f) => document.fonts.load(f)))
      .finally(() => setFontsReady(true));
  }, []);

  const step = useCallback((d: number) => setProject((p) => (p + d + PROJECTS.length) % PROJECTS.length), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') go('overview');
      if (view === 'work' && e.key === 'ArrowRight') step(1);
      if (view === 'work' && e.key === 'ArrowLeft') step(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [view, go, step]);

  const moveTip = (e: React.PointerEvent) => {
    const t = tipRef.current;
    if (!t) return;
    const r = e.currentTarget.getBoundingClientRect();
    t.style.left = e.clientX - r.left + 'px';
    t.style.top = e.clientY - r.top + 'px';
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(OWNER.email); setCopied('Copied'); }
    catch { setCopied('Select the address above'); }
    setTimeout(() => setCopied('Copy email'), 2000);
  };

  const p = PROJECTS[project];

  return (
    <>
      <header data-show={phase === 'ready'} data-menu={menuOpen}>
        <div className="who"><b>{OWNER.name}</b><span>{OWNER.role}</span></div>
        {/* sections: a row of tabs on wide screens, a dropdown from the menu button on phones */}
        <nav aria-label="Sections" id="sections">
          {VIEW_ORDER.map((v) => (
            <button key={v} aria-current={view === v} onClick={() => { setMenuOpen(false); go(v); }}>{VIEWS[v].label}</button>
          ))}
        </nav>
        <div className="tools">
          {view === 'overview' && turned && (
            <button className="icon reset" aria-label="Reset the view" title="Back to the starting view" onClick={resetView}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                <path d="M4 4v4.5h4.5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          <button className="icon" aria-pressed={soundOn} aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'} onClick={toggleSound}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
              {soundOn
                ? <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                : <path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
            </svg>
          </button>
          <button className="menu" aria-expanded={menuOpen} aria-controls="sections" onClick={() => setMenuOpen((o) => !o)}>
            {VIEWS[view].label}
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </header>

      <div className="stage" onPointerMove={moveTip}>
        <Studio view={view} project={project} fontsReady={fontsReady} light={light} go={go} setHover={setHover} selectProject={setProject}
          phase={phase} introStart={introStart} playDay={playDay} resetTick={resetTick} onTurn={onTurn} />
        {/* time of day: just the time and a play button; hover or tap the time to open the slider */}
        <div className="clock" data-show={phase === 'ready'} data-open={clockOpen} ref={clockRef}
          onMouseEnter={() => setClockOpen(true)} onMouseLeave={() => setClockOpen(false)}>
          <button className="time" aria-expanded={clockOpen} aria-controls="clock-more" onClick={() => setClockOpen((o) => !o)}
            title="Change the time of day">
            <b>{formatHour(hour)}</b>
            <span className="mood">{light.label}{override === null ? ' · your time' : ''}</span>
          </button>
          <div className="more" id="clock-more">
            <input id="hour" type="range" min={0} max={23.75} step={0.25} value={hour} aria-label="Time of day"
              onChange={(e) => setOverride(Number(e.target.value))} />
            {override !== null && (
              <button className="live" onClick={() => { if (lapse.current) cancelAnimationFrame(lapse.current); lapse.current = null; setOverride(null); }}>Live</button>
            )}
          </div>
          <button className="play" onClick={playDay} aria-label="Play the whole day" title="Play the whole day in a few seconds">
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 5v14l12-7z" fill="currentColor" /></svg>
          </button>
        </div>
        {/* lights coming on, and the loading screen */}
        <div className={`blackout ${phase}`} aria-hidden="true" />
        <div className={`loader ${phase === 'loading' ? '' : 'gone'} ${canEnter ? 'can-enter' : ''}`} role="status" aria-live="polite">
          <b>{OWNER.name}</b>
          <span>{OWNER.role}</span>
          {canEnter ? (
            <div className="enter">
              <button className="btn main" onClick={() => enter(true)}>Enter with sound</button>
              <button className="btn" onClick={() => enter(false)}>Enter quietly</button>
            </div>
          ) : (
            <>
              <div className="bar"><i style={{ width: `${Math.round(progress)}%` }} /></div>
              <small>Setting up the studio · {Math.round(progress)}%</small>
            </>
          )}
        </div>
        {phase === 'intro' && <button className="skip" onClick={() => setPhase('ready')}>Skip intro</button>}
        <div ref={tipRef} className="tip" style={{ opacity: hover ? 1 : 0 }}>{hover}</div>
      </div>

      <div className="panel" data-show={phase === 'ready'}>
        {view === 'overview' && (
          <section>
            <h1>Come into the studio</h1>
            <p>I design and build websites that are easy to use and look good on every screen. Drag to look around the studio, and click the monitor, the photos, the pinboard, the sticky notes or the calendar to visit them.</p>
            <div className="row">
              <button className="btn main" onClick={() => go('work')}>See my work</button>
              <button className="btn" onClick={() => go('contact')}>Book a call</button>
            </div>
          </section>
        )}
        {view === 'work' && (
          <section>
            <p className="mute">{p.meta}</p>
            <h2>{p.title}</h2>
            {/* maadded icons to contact */}
            <ul className="tags">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
            {/* <p className="mute">{p.embed === false ? 'Screenshot shown.' : "That's the live site on the screen. Scroll and click around in it."}</p> */}
            <p><a className="link" href={p.url} target="_blank" rel="noreferrer">Open it full size ↗</a></p>
            <div className="row pager">
              <button className="btn" onClick={() => step(-1)} aria-label="Previous project">← Prev</button>
              <button className="btn main" onClick={() => step(1)} aria-label="Next project">Next →</button>
              <span className="count">{project + 1} of {PROJECTS.length}</span>
            </div>
          </section>
        )}
        {view === 'about' && (
          <section>
            <h2>{ABOUT.heading}</h2>
            <p>{ABOUT.text}</p>
            <ul className="skills">{ABOUT.skills.map((s) => <li key={s}>{s}</li>)}</ul>
            {/* <p className="mute">Hover over the board; the pink note takes you to my contact details.</p> */}
            {/* <p className="mute">{ABOUT.footnote}</p> */}
          </section>
        )}
        {view === 'process' && (
          <section>
            <h2>How I work</h2>
            <ol className="steps">{PROCESS.map((s) => <li key={s.step}><b>{s.step}</b><span>{s.text}</span></li>)}</ol>
          </section>
        )}
        {view === 'contact' && (
          <section>
            <h2>Let&apos;s talk</h2>
            <p>{OWNER.contactText}</p>
            <p className="mail">{OWNER.email}</p>
            <div className="row">
              <a className="btn main" href={`mailto:${OWNER.email}`}>Email me</a>
              <button className="btn" onClick={copy}>{copied}</button>
            </div>
            <ul className="contact">
              <li><span><PhoneCall /></span><a href={OWNER.phoneHref}>{OWNER.phone}</a></li>
              <li><span><img src="/icons/github.webp" width={30}/></span><a href={OWNER.github.href} target="_blank" rel="noreferrer">{OWNER.github.label}</a></li>
              <li><span><img src="/icons/linkedin.webp" width={30} /></span><a href={OWNER.linkedin.href} target="_blank" rel="noreferrer">{OWNER.linkedin.label}</a></li>
              <li><span>CV</span><a href={OWNER.resume} target="_blank" rel="noreferrer">Download my CV</a></li>
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
