'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { Hotspot, useCanvasTexture, useImage } from './helpers';
import { useStudio } from './StudioContext';
import { ABOUT, OWNER, POLAROIDS, PROJECTS } from '@/lib/content';
import { drawArt, drawBoard, drawCalendar, drawIdle, drawIntro, drawLaptop, drawLoading, drawNameCard, drawPhoto, drawPolaroid, drawSketchbook, drawSticker, drawSticky, type Draw } from '@/lib/draw';
import { stackIcon } from '@/lib/stack';

/*
  Everything in the room that shows your content, drawn on top of the baked Blender model.
  These read from lib/content.ts, so changing a project or the calendar needs no trip to Blender.
  Paper and prints are unlit (like the baked room) and tinted to sit in its light, which
  follows the time of day (light.paper).
*/
type V3 = [number, number, number];
const HALF_PI = Math.PI / 2;
const invisible = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

/** A tint colour scaled by the current time-of-day paper light. */
function useLit(tint: string) {
  const { light } = useStudio();
  return useMemo(() => {
    const c = new THREE.Color(tint);
    return new THREE.Color(c.r * light.paper[0], c.g * light.paper[1], c.b * light.paper[2]);
  }, [tint, light.paper]);
}

function Sheet({ tex, size, position, rotation, tint = '#d8cdc2', glow = false }: {
  tex: THREE.Texture; size: [number, number]; position: V3; rotation?: V3; tint?: string; glow?: boolean;
}) {
  const lit = useLit(tint);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} color={glow ? '#ffffff' : lit} toneMapped={false} />
    </mesh>
  );
}

function HitArea({ size, position, rotation }: { size: [number, number]; position: V3; rotation?: V3 }) {
  return (
    <mesh position={position} rotation={rotation} material={invisible}>
      <planeGeometry args={size} />
    </mesh>
  );
}

/*
  The live website, in an iframe laid over the monitor.
  In the Work view the camera faces the screen straight on, so a flat overlay, centred on the
  screen and scaled every frame to its on-screen width, lines up exactly (and keeps text crisp).
  It is only mounted in the Work view, so the sites don't load until someone asks to see the work.
  Until the page has loaded (or if a site refuses to be embedded), the screenshot shows underneath.
*/
const SITE_W = 1280, SITE_H = 612;
const SCREEN_CENTER: V3 = [-0.3, 1.17, 0.2162];
const SCREEN_W = 0.92;
function LiveSite({ loaded, onLoad }: { loaded: boolean; onLoad: () => void }) {
  const { view, project, phase } = useStudio();
  const p = PROJECTS[project];
  const inner = useRef<HTMLDivElement>(null);
  const left = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    if (!inner.current) return;
    left.set(SCREEN_CENTER[0] - SCREEN_W / 2, SCREEN_CENTER[1], SCREEN_CENTER[2]).project(camera);
    right.set(SCREEN_CENTER[0] + SCREEN_W / 2, SCREEN_CENTER[1], SCREEN_CENTER[2]).project(camera);
    const px = ((right.x - left.x) / 2) * size.width;
    inner.current.style.transform = `scale(${px / SITE_W})`;
  });
  // Mounted as soon as the studio is ready, so the current project's site is already loaded by the
  // time someone opens Work. Outside Work it stays hidden (but keeps its page).
  if (phase !== 'ready' || p.embed === false) return null;
  const shown = view === 'work';
  return (
    <Html position={SCREEN_CENTER} zIndexRange={[10, 0]}>
      {/* zero-size anchor at the screen centre; only the scaled page itself takes clicks */}
      <div style={{ width: 0, height: 0, pointerEvents: 'none' }}>
        <div
          ref={inner}
          style={{
            position: 'absolute', left: -SITE_W / 2, top: -SITE_H / 2, width: SITE_W, height: SITE_H,
            transformOrigin: 'center center', transform: 'scale(0)', pointerEvents: shown ? 'auto' : 'none',
            visibility: shown ? 'visible' : 'hidden',
          }}
        >
          <iframe
            key={p.url}
            src={p.url}
            title={`${p.title}, live site`}
            width={SITE_W}
            height={SITE_H}
            onLoad={onLoad}
            style={{ display: 'block', border: 0, background: '#fff', opacity: loaded ? 1 : 0, transition: 'opacity .4s' }}
          />
        </div>
      </div>
    </Html>
  );
}

/*
  The monitor screen. No screenshots: outside the Work view it shows a calm "screensaver" for the
  current project; in the Work view it plays a browser-style loading animation until the live site
  has loaded over it.
*/
function MonitorScreen() {
  const { project, view, phase, introStart } = useStudio();
  const p = PROJECTS[project];
  const [loaded, setLoaded] = useState(false);
  const since = useRef(0);
  useEffect(() => { setLoaded(false); }, [project]);
  useEffect(() => { since.current = performance.now() / 1000; }, [project, view]);
  const { canvas, tex } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 490;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { canvas: c, tex: t };
  }, []);
  const last = useRef(0);
  useFrame(() => {
    const now = performance.now() / 1000;
    if (now - last.current < 1 / 30) return; // 30 fps is plenty for a screen
    last.current = now;
    if (phase === 'ready' && view === 'work' && loaded) return; // the live site covers it
    const g = canvas.getContext('2d')!;
    const t = now - since.current;
    const draw = phase !== 'ready' ? drawIntro(phase === 'intro' ? now - introStart : 0)
      : view === 'work' ? drawLoading(p, t, p.embed === false) : drawIdle(p, now);
    draw(g, canvas.width, canvas.height);
    tex.needsUpdate = true;
  });
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <>
      <Hotspot to="work" label="Work">
        <HitArea size={[0.96, 0.48]} position={[-0.3, 1.17, 0.2153]} />
        <Sheet tex={tex} size={[0.92, 0.44]} position={[-0.3, 1.17, 0.2158]} glow />
      </Hotspot>
      <LiveSite loaded={loaded} onLoad={() => setLoaded(true)} />
    </>
  );
}

function LaptopScreen() {
  const tex = useCanvasTexture(512, 320, drawLaptop);
  return (
    <Hotspot to="work" label="Work">
      <group position={[-1.45, 0.86, 0.42]} rotation={[0.2, 0.25, 0]}>
        <group position={[0, 0.008, -0.17]} rotation={[-0.25, 0, 0]}>
          <Sheet tex={tex} size={[0.46, 0.29]} position={[0, 0.165, 0.0058]} tint="#bfbfbf" />
        </group>
      </group>
    </Hotspot>
  );
}

/* ---------- About: cork pinboard ---------- */

const BOARD: V3 = [0.12, 1.93, 0.034]; // centre of the cork surface
const easeOutBack = (x: number) => { const c = 1.7; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

type PieceProps = {
  draw: Draw; deps?: unknown[]; px: [number, number]; size: [number, number]; at: [number, number];
  tilt: number; order: number; pin?: string; enteredAt: React.MutableRefObject<number>;
  onClick?: () => void; label?: string; shadow?: boolean;
};

/* One thing pinned to the board. Pops on when the About view opens; lifts when hovered. */
function Piece({ draw, deps = [], px, size, at, tilt, order, pin, enteredAt, onClick, label, shadow = true }: PieceProps) {
  const { view, setHover } = useStudio();
  const tex = useCanvasTexture(px[0], px[1], draw, deps);
  const lit = useLit('#e2d6ca');
  const ref = useRef<THREE.Group>(null);
  const hovered = useRef(false);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = performance.now() / 1000 - enteredAt.current - 0.35 - order * 0.07;
    const pop = view === 'about' ? Math.min(1, Math.max(0, t / 0.5)) : 1;
    const s = 0.55 + 0.45 * easeOutBack(pop);
    const lift = hovered.current && view === 'about' ? 0.03 : 0;
    g.scale.setScalar(pop === 0 ? 0.001 : s);
    g.position.z += (lift + (1 - pop) * 0.08 - g.position.z) * 0.18;
    g.rotation.z += ((hovered.current && view === 'about' ? tilt * 0.3 : tilt) - g.rotation.z) * 0.15;
  });
  const over = (e: ThreeEvent<PointerEvent>) => {
    if (view !== 'about') return;
    e.stopPropagation();
    hovered.current = true;
    if (onClick) document.body.style.cursor = 'pointer';
    if (label) setHover(label);
  };
  const out = () => { hovered.current = false; document.body.style.cursor = ''; if (label) setHover(null); };
  const click = (e: ThreeEvent<MouseEvent>) => { if (e.delta > 6) return; if (view === 'about' && onClick) { e.stopPropagation(); setHover(null); onClick(); } };
  return (
    <group position={[BOARD[0] + at[0], BOARD[1] + at[1], BOARD[2]]}>
      <group ref={ref} rotation={[0, 0, tilt]}>
        {/* soft shadow (stickers draw their own round one) */}
        {shadow && (
          <mesh position={[0.006, -0.009, 0.0005]}>
            <planeGeometry args={[size[0] * 1.02, size[1] * 1.02]} />
            <meshBasicMaterial color="#000" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        )}
        <mesh position={[0, 0, 0.002]} onPointerOver={over} onPointerOut={out} onClick={click}>
          <planeGeometry args={size} />
          <meshBasicMaterial map={tex} color={lit} toneMapped={false} transparent alphaTest={0.01} />
        </mesh>
        {pin && (
          <mesh position={[0, size[1] / 2 - 0.022, 0.012]}>
            <sphereGeometry args={[0.009, 14, 10]} />
            <meshBasicMaterial color={pin} toneMapped={false} />
          </mesh>
        )}
      </group>
    </group>
  );
}

function Pinboard() {
  const { view, go } = useStudio();
  const photo = useImage(OWNER.photo);
  const enteredAt = useRef(-100);
  useEffect(() => { if (view === 'about') enteredAt.current = performance.now() / 1000; }, [view]);
  // Tidy grid on a 1 m board: photo + name card on top, the two notes side by side under the card
  // (lined up with its edges), and the stack stickers in two even rows of four along the bottom.
  const col = [-0.33, -0.11, 0.11, 0.33];
  return (
    <group>
      {view !== 'about' && (
        <Hotspot to="about" label="About me">
          <HitArea size={[1.06, 1.06]} position={[BOARD[0], BOARD[1], BOARD[2] + 0.03]} />
        </Hotspot>
      )}
      <Piece draw={drawPhoto(photo)} deps={[photo]} px={[300, 360]} size={[0.3, 0.36]} at={[-0.25, 0.2]} tilt={-0.03} order={0} pin="#c9473a" enteredAt={enteredAt} />
      <Piece draw={drawNameCard} px={[440, 200]} size={[0.44, 0.2]} at={[0.2, 0.3]} tilt={0.012} order={1} pin="#ffd84a" enteredAt={enteredAt} />
      <Piece draw={drawSticky(ABOUT.note)} px={[256, 256]} size={[0.2, 0.2]} at={[0.09, 0.04]} tilt={0.02} order={2} enteredAt={enteredAt} />
      <Piece draw={drawSticky('Say hi →', '#f59ab5')} px={[230, 166]} size={[0.18, 0.13]} at={[0.33, 0.075]} tilt={-0.025} order={3}
        enteredAt={enteredAt} onClick={() => go('contact')} label="Contact me" />
      {ABOUT.skills.slice(0, 8).map((skill, i) => (
        <Piece key={skill} draw={drawSticker(skill, stackIcon(skill))} deps={[skill]} px={[200, 200]} size={[0.12, 0.12]}
          at={[col[i % 4], i < 4 ? -0.2 : -0.37]} tilt={(i % 2 ? 1 : -1) * 0.04}
          order={4 + i} enteredAt={enteredAt} label={skill} shadow={false} />
      ))}
    </group>
  );
}

function CalendarSheet() {
  const tex = useCanvasTexture(620, 720, drawCalendar);
  return (
    <Hotspot to="contact" label="Contact">
      <Sheet tex={tex} size={[0.62, 0.72]} position={[1.598, 1.25, 1.25]} rotation={[0, -HALF_PI, 0]} tint="#e6dcd2" />
    </Hotspot>
  );
}

function BoardSheet() {
  const tex = useCanvasTexture(1300, 950, drawBoard);
  return (
    <Hotspot to="process" label="My process">
      <Sheet tex={tex} size={[1.3, 0.95]} position={[-2.75, 1.55, 0.0265]} tint="#cfc4ba" />
    </Hotspot>
  );
}

function ArtPrint() {
  const tex = useCanvasTexture(300, 400, drawArt);
  return <Sheet tex={tex} size={[0.34, 0.46]} position={[1.574, 1.6, 0.38]} rotation={[0, -HALF_PI, 0]} tint="#e0d6cc" />;
}

function SketchPage() {
  const tex = useCanvasTexture(768, 330, drawSketchbook);
  return (
    <group position={[-0.86, 0.774, 0.6]} rotation={[0, 0.18, 0]}>
      <Sheet tex={tex} size={[0.33, 0.142]} position={[0, 0.0036, 0]} rotation={[-HALF_PI, 0, 0]} tint="#e2d6c8" />
    </group>
  );
}

function Polaroid({ index, position, tilt }: { index: number; position: V3; tilt: number }) {
  const { selectProject } = useStudio();
  const p = PROJECTS[index];
  const img = useImage(p.image);
  const tex = useCanvasTexture(256, 300, drawPolaroid(p, img), [img]);
  return (
    <group position={position} rotation={[0, 0, tilt]}>
      <Hotspot to="work" label={p.title} onSelect={() => selectProject(index)}>
        <Sheet tex={tex} size={[0.15, 0.176]} position={[0, -0.095, 0]} tint="#e8d8c4" />
      </Hotspot>
      <mesh position={[0, 0, 0.004]}>
        <boxGeometry args={[0.012, 0.03, 0.008]} />
        <meshBasicMaterial color="#9c7c4c" toneMapped={false} />
      </mesh>
    </group>
  );
}

/* Wire, glowing bulbs and the pegged project photos. (Their light on the wall is baked into the model.) */
function StringLights() {
  const { light } = useStudio();
  // Bulbs are brighter than white (HDR) when on, so the bloom pass makes them glow; each flickers a little.
  const bulbMats = useMemo(() => Array.from({ length: 15 }, () => new THREE.MeshBasicMaterial({ toneMapped: false })), []);
  const off = useMemo(() => new THREE.Color('#3a332c'), []);
  const on = useMemo(() => new THREE.Color('#ffd9a0'), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    bulbMats.forEach((m, i) => {
      const flick = 1 + 0.12 * Math.sin(t * (2.3 + i * 0.37) + i * 1.7) * Math.sin(t * (5.1 + i * 0.21));
      m.color.copy(off).lerp(on, light.bulbs).multiplyScalar(1 + light.bulbs * 2.6 * flick);
    });
  });
  const x0 = -3.45, x1 = -1.55, top = 2.74, sag = 0.16;
  const at = (t: number): V3 => [x0 + (x1 - x0) * t, top - sag * (1 - (2 * t - 1) ** 2), 0.06];
  const wire = useMemo(() => {
    const pts = Array.from({ length: 30 }, (_, i) => new THREE.Vector3(...at(i / 29)));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0025, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const bulbs = Array.from({ length: 15 }, (_, i) => at((i + 0.5) / 15));
  const spots = POLAROIDS.map((_, i) => (i + 0.75) / (POLAROIDS.length + 0.5));
  return (
    <group>
      <mesh geometry={wire}>
        <meshBasicMaterial color="#141414" />
      </mesh>
      {bulbs.map((b, i) => (
        <mesh key={i} position={[b[0], b[1] - 0.02, b[2] + 0.01]} material={bulbMats[i]}>
          <sphereGeometry args={[0.013, 12, 10]} />
        </mesh>
      ))}
      {POLAROIDS.map((pi, i) => {
        const [x, y, z] = at(spots[i]);
        return <Polaroid key={pi} index={pi} position={[x, y - 0.004, z + 0.005]} tilt={(i % 2 ? 1 : -1) * (0.04 + (i % 3) * 0.03)} />;
      })}
    </group>
  );
}

export function Overlays() {
  return (
    <>
      <MonitorScreen />
      <LaptopScreen />
      <Pinboard />
      <CalendarSheet />
      <BoardSheet />
      <ArtPrint />
      <SketchPage />
      <StringLights />
    </>
  );
}
