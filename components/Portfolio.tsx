'use client';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ABOUT, OWNER, PROCESS, PROJECTS, VIEWS, VIEW_ORDER, type ViewId } from '@/lib/content';
import { formatHour, lightingAt, localHour } from '@/lib/lighting';

// WebGL only runs in the browser, so the scene skips server rendering.
const Studio = dynamic(() => import('./scene/Studio'), {
  ssr: false,
  loading: () => <div className="load">Setting up the studio…</div>,
});

const isView = (v: string): v is ViewId => v in VIEWS;

export default function Portfolio() {
  const [view, setView] = useState<ViewId>('overview');
  const [project, setProject] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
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

  const go = useCallback((v: ViewId) => {
    setView(v);
    const hash = v === 'overview' ? '' : '#' + v;
    if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
  }, []);

  // Deep links: /#work, /#contact, ...
  useEffect(() => {
    const sync = () => { const h = location.hash.slice(1); setView(isView(h) ? h : 'overview'); };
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
      <header>
        <div className="who"><b>{OWNER.name}</b><span>{OWNER.role}</span></div>
        <nav aria-label="Sections">
          {VIEW_ORDER.map((v) => (
            <button key={v} aria-current={view === v} onClick={() => go(v)}>{VIEWS[v].label}</button>
          ))}
        </nav>
      </header>

      <div className="stage" onPointerMove={moveTip}>
        <Studio view={view} project={project} fontsReady={fontsReady} light={light} go={go} setHover={setHover} selectProject={setProject} />
        <div className="clock">
          <label htmlFor="hour">
            <b>{formatHour(hour)}</b> <span>{light.label}{override === null ? ' · your time' : ''}</span>
          </label>
          <input id="hour" type="range" min={0} max={23.75} step={0.25} value={hour} aria-label="Time of day"
            onChange={(e) => setOverride(Number(e.target.value))} />
          {override !== null && <button onClick={() => setOverride(null)}>Live</button>}
        </div>
        <div ref={tipRef} className="tip" style={{ opacity: hover ? 1 : 0 }}>{hover}</div>
      </div>

      <div className="panel">
        {view === 'overview' && (
          <section>
            <h1>Come into the studio</h1>
            <p>I design and build websites that are easy to use and look good on every screen. Have a look around: click the monitor, the photos on the string lights, the pinboard, the sticky notes or the calendar.</p>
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
            <p>{p.text}</p>
            <ul className="tags">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
            <p className="mute">{p.embed === false ? 'Screenshot shown.' : "That's the live site on the screen. Scroll and click around in it."}</p>
            <p><a className="link" href={p.url} target="_blank" rel="noreferrer">Open it full size ↗</a></p>
            <div className="row">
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
            <p className="mute">Hover over the board; the pink note takes you to my contact details.</p>
            <p className="mute">{ABOUT.footnote}</p>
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
              <li><span>Phone</span><a href={OWNER.phoneHref}>{OWNER.phone}</a></li>
              <li><span>GitHub</span><a href={OWNER.github.href} target="_blank" rel="noreferrer">{OWNER.github.label}</a></li>
              <li><span>LinkedIn</span><a href={OWNER.linkedin.href} target="_blank" rel="noreferrer">{OWNER.linkedin.label}</a></li>
              <li><span>CV</span><a href={OWNER.resume} target="_blank" rel="noreferrer">Download my CV</a></li>
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
