'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { Hotspot, useCanvasTexture, useImage } from './helpers';
import { useStudio } from './StudioContext';
import { ABOUT, OWNER, POLAROIDS, PROJECTS } from '@/lib/content';
import { drawArt, drawBoard, drawCalendar, drawIdle, drawIntro, drawLaptop, drawLoading, drawNameCard, drawPhoto, drawPolaroid, drawSketchbook, drawSticker, drawSticky, drawSwatches, type Draw } from '@/lib/draw';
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
  The live website on the monitor, done as a "cut-out" so it looks like part of the room:

  1. The site (an iframe) sits BEHIND the 3D canvas. Each frame it is warped onto the monitor screen's
     four on-screen corners with a CSS perspective (homography) transform.
  2. The 3D scene draws a fully transparent patch exactly where the screen is, so the site shows through.
     Because the 3D monitor frames it, the edges always line up with the bezel, and anything in front of
     the screen (the chair, dust, glow) still draws over it.
  3. A faint glass reflection is drawn over the screen in 3D.
  4. In Work, when the pointer is over the screen, the canvas lets clicks and scrolling through to the site.
  The site loads once the studio is ready and stays loaded, so Work opens with it already there.
*/
const SITE_W = 1280, SITE_H = 612;
const SCREEN_CENTER: V3 = [-0.3, 1.17, 0.2158];
const SCREEN_W = 0.92, SCREEN_H = 0.44;

// projective transform that maps the rectangle (0,0)-(w,h) onto four points (from "CSS3D quad mapping")
type M3 = number[];
const adj = (m: M3): M3 => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
const mul = (a: M3, b: M3): M3 => { const c = Array(9).fill(0); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) c[3 * i + j] += a[3 * i + k] * b[3 * k + j]; return c; };
const mulv = (m: M3, v: number[]) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const basis = (p: number[]): M3 => { const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1]; const v = mulv(adj(m), [p[6], p[7], 1]); return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
function quadMatrix(w: number, h: number, dst: number[]) {
  const t = mul(basis(dst), adj(basis([0, 0, w, 0, w, h, 0, h])));
  for (let i = 0; i < 9; i++) t[i] /= t[8];
  return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
}
// is point (x, y) inside the convex quad given as [x0,y0, x1,y1, x2,y2, x3,y3]?
function inQuad(x: number, y: number, q: number[]) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const x1 = q[i * 2], y1 = q[i * 2 + 1], x2 = q[((i + 1) % 4) * 2], y2 = q[((i + 1) % 4) * 2 + 1];
    const c = Math.sign((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1));
    if (c !== 0) { if (sign === 0) sign = c; else if (c !== sign) return false; }
  }
  return true;
}

type Live = { shown: boolean; quad: number[] };

function LiveSite({ loaded, onLoad, live }: { loaded: boolean; onLoad: () => void; live: React.MutableRefObject<Live> }) {
  const { view, project, phase } = useStudio();
  const p = PROJECTS[project];
  const inner = useRef<HTMLDivElement>(null);
  const { gl } = useThree();
  const corners = useMemo(() => {
    const [cx, cy, cz] = SCREEN_CENTER, hw = SCREEN_W / 2, hh = SCREEN_H / 2;
    return [[cx - hw, cy + hh, cz], [cx + hw, cy + hh, cz], [cx + hw, cy - hh, cz], [cx - hw, cy - hh, cz]].map((c) => new THREE.Vector3(...c));
  }, []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const active = phase === 'ready' && p.embed !== false;

  useFrame(({ camera, size }) => {
    const el = inner.current;
    const facing = camera.position.z > SCREEN_CENTER[2] + 0.02;
    const q: number[] = [];
    let behind = false;
    for (const c of corners) {
      tmp.copy(c).project(camera);
      if (tmp.z > 1 || tmp.z < -1) behind = true;
      q.push(((tmp.x + 1) / 2) * size.width, ((1 - tmp.y) / 2) * size.height);
    }
    const shown = active && loaded && facing && !behind;
    live.current.shown = shown;
    live.current.quad = q;
    if (!el) return;
    el.style.visibility = facing && !behind ? 'visible' : 'hidden';
    if (facing && !behind) el.style.transform = quadMatrix(SITE_W, SITE_H, q);
  }, -0.5); // after the camera (-1), before rendering

  // In Work, let the pointer through the canvas to the site whenever it's over the screen.
  useEffect(() => {
    const canvas = gl.domElement;
    const host = canvas.parentElement?.parentElement ?? canvas.parentElement!;
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const over = view === 'work' && live.current.shown && inQuad(e.clientX - r.left, e.clientY - r.top, live.current.quad);
      canvas.style.pointerEvents = over ? 'none' : 'auto';
    };
    host.addEventListener('pointermove', onMove);
    document.addEventListener('pointermove', onMove);
    if (view !== 'work') canvas.style.pointerEvents = 'auto';
    return () => { host.removeEventListener('pointermove', onMove); document.removeEventListener('pointermove', onMove); canvas.style.pointerEvents = 'auto'; };
  }, [gl, view, live]);

  if (!active) return null;
  return (
    <Html calculatePosition={() => [0, 0]} zIndexRange={[0, 0]} prepend>
      <div style={{ width: 0, height: 0 }}>
        <div ref={inner} style={{ position: 'absolute', left: 0, top: 0, width: SITE_W, height: SITE_H, transformOrigin: '0 0', visibility: 'hidden', background: '#0d0e10' }}>
          <iframe
            key={p.url}
            src={p.url}
            title={`${p.title}, live site`}
            width={SITE_W}
            height={SITE_H}
            onLoad={onLoad}
            style={{ display: 'block', border: 0, background: '#fff' }}
          />
        </div>
      </div>
    </Html>
  );
}

/* A transparent patch the size of the screen: where it's drawn, the site behind the canvas shows through. */
const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, blending: THREE.NoBlending, toneMapped: false });

/* Faint reflection on the screen glass; shifts a little with the viewing angle. */
const glassMat = new THREE.ShaderMaterial({
  uniforms: { uTint: { value: new THREE.Color(1, 0.95, 0.88) } },
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying vec3 vView;
    void main() {
      vUv = uv;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vView = normalize(cameraPosition - w.xyz);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uTint; varying vec2 vUv; varying vec3 vView;
    void main() {
      float sweep = vUv.x * 0.8 + vUv.y + vView.x * 0.6;
      float band = smoothstep(0.55, 0.75, sweep) * (1.0 - smoothstep(0.85, 1.15, sweep));
      float fres = pow(1.0 - clamp(vView.z, 0.0, 1.0), 2.0);
      float edge = smoothstep(0.0, 0.03, vUv.x) * smoothstep(0.0, 0.03, vUv.y) * smoothstep(0.0, 0.03, 1.0 - vUv.x) * smoothstep(0.0, 0.03, 1.0 - vUv.y);
      float a = (0.045 * band + 0.10 * fres) * edge + (1.0 - edge) * 0.25;
      gl_FragColor = vec4(uTint * a, a);
    }`,
  transparent: true, depthWrite: false, toneMapped: false,
});

/*
  The monitor screen. Under the live site it shows the drawn screens: the intro (name typing),
  a calm "screensaver", or the loading animation in Work while the site loads.
*/
function MonitorScreen() {
  const { project, view, phase, introStart, light } = useStudio();
  const p = PROJECTS[project];
  const [loaded, setLoaded] = useState(false);
  const live = useRef<Live>({ shown: false, quad: [] });
  const hole = useRef<THREE.Mesh>(null);
  const glass = useRef<THREE.Mesh>(null);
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
    if (hole.current) hole.current.visible = live.current.shown;
    if (glass.current) {
      glass.current.visible = live.current.shown;
      (glass.current.material as THREE.ShaderMaterial).uniforms.uTint.value.setRGB(...light.sun).lerp(new THREE.Color(1, 1, 1), 0.5);
    }
    const now = performance.now() / 1000;
    if (now - last.current < 1 / 30) return; // 30 fps is plenty for a screen
    last.current = now;
    if (live.current.shown) return; // the live site is showing through
    const g = canvas.getContext('2d')!;
    const t = now - since.current;
    const draw = phase !== 'ready' ? drawIntro(phase === 'intro' ? now - introStart : 0)
      : view === 'work' ? drawLoading(p, t, p.embed === false) : drawIdle(p, now);
    draw(g, canvas.width, canvas.height);
    tex.needsUpdate = true;
  });
  useEffect(() => () => tex.dispose(), [tex]);
  const [cx, cy, cz] = SCREEN_CENTER;
  return (
    <>
      <Hotspot to="work" label="Work">
        <HitArea size={[0.96, 0.48]} position={[cx, cy, 0.2153]} />
        <Sheet tex={tex} size={[SCREEN_W, SCREEN_H]} position={[cx, cy, cz]} glow />
      </Hotspot>
      <mesh ref={hole} position={[cx, cy, cz + 0.0003]} material={holeMat} renderOrder={1} visible={false} raycast={() => null}>
        <planeGeometry args={[SCREEN_W, SCREEN_H]} />
      </mesh>
      <mesh ref={glass} position={[cx, cy, cz + 0.0006]} material={glassMat} renderOrder={2} visible={false} raycast={() => null}>
        <planeGeometry args={[SCREEN_W, SCREEN_H]} />
      </mesh>
      <LiveSite loaded={loaded} onLoad={() => setLoaded(true)} live={live} />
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
  const click = (e: ThreeEvent<MouseEvent>) => { if (view === 'about' && onClick) { e.stopPropagation(); setHover(null); onClick(); } };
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
  const tagX = [-0.33, -0.11, 0.11, 0.33];
  return (
    <group>
      {view !== 'about' && (
        <Hotspot to="about" label="About me">
          <HitArea size={[1.06, 1.06]} position={[BOARD[0], BOARD[1], BOARD[2] + 0.03]} />
        </Hotspot>
      )}
      <Piece draw={drawPhoto(photo)} deps={[photo]} px={[300, 360]} size={[0.3, 0.36]} at={[-0.25, 0.17]} tilt={-0.06} order={0} pin="#c9473a" enteredAt={enteredAt} />
      <Piece draw={drawNameCard} px={[440, 200]} size={[0.44, 0.2]} at={[0.2, 0.3]} tilt={0.025} order={1} pin="#ffd84a" enteredAt={enteredAt} />
      <Piece draw={drawSticky(ABOUT.note)} px={[256, 256]} size={[0.2, 0.2]} at={[0.27, 0.04]} tilt={0.07} order={2} enteredAt={enteredAt} />
      <Piece draw={drawSwatches} px={[360, 100]} size={[0.36, 0.1]} at={[-0.25, -0.1]} tilt={-0.02} order={3} pin="#2f8f9a" enteredAt={enteredAt} />
      {ABOUT.skills.slice(0, 8).map((skill, i) => (
        <Piece key={skill} draw={drawSticker(skill, stackIcon(skill))} deps={[skill]} px={[200, 200]} size={[0.12, 0.12]}
          at={[tagX[i % 4] + (i % 2 ? 0.015 : -0.01), i < 4 ? -0.2 : -0.33]} tilt={((i * 37) % 7 - 3) * 0.06}
          order={4 + i} enteredAt={enteredAt} label={skill} shadow={false} />
      ))}
      <Piece draw={drawSticky('Say hi →', '#f59ab5')} px={[220, 160]} size={[0.16, 0.115]} at={[0.0, -0.445]} tilt={-0.05} order={12}
        enteredAt={enteredAt} onClick={() => go('contact')} label="Contact me" />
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
