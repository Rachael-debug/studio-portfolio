'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { Hotspot, useCanvasTexture, useImage } from './helpers';
import { useStudio } from './StudioContext';
import { POLAROIDS, PROJECTS } from '@/lib/content';
import { drawArt, drawBoard, drawCalendar, drawLaptop, drawPolaroid, drawPoster, drawScreen, drawSketchbook } from '@/lib/draw';

/*
  Everything in the room that shows your content, drawn on top of the baked Blender model.
  These read from lib/content.ts, so changing a project or the calendar needs no trip to Blender.
  Paper and prints are unlit (like the baked room) and tinted to sit in its light.
*/
type V3 = [number, number, number];
const HALF_PI = Math.PI / 2;
const invisible = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });

function Sheet({ tex, size, position, rotation, tint = '#d8cdc2', glow = false }: {
  tex: THREE.Texture; size: [number, number]; position: V3; rotation?: V3; tint?: string; glow?: boolean;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} color={glow ? '#ffffff' : tint} toneMapped={false} />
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

function MonitorScreen() {
  const { project } = useStudio();
  const p = PROJECTS[project];
  const img = useImage(p.image);
  const tex = useCanvasTexture(1024, 490, drawScreen(p, img), [project, img]);
  return (
    <Hotspot to="work" label="Work">
      <HitArea size={[0.96, 0.48]} position={[-0.3, 1.17, 0.2153]} />
      <Sheet tex={tex} size={[0.92, 0.44]} position={[-0.3, 1.17, 0.2158]} glow />
    </Hotspot>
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

function PosterPrint() {
  const tex = useCanvasTexture(600, 800, drawPoster);
  return (
    <Hotspot to="about" label="About me">
      <HitArea size={[0.72, 0.92]} position={[0.12, 1.86, 0.0335]} />
      <Sheet tex={tex} size={[0.42, 0.56]} position={[0.12, 1.86, 0.0345]} tint="#d6cdc4" />
    </Hotspot>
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
        <mesh key={i} position={[b[0], b[1] - 0.02, b[2] + 0.01]}>
          <sphereGeometry args={[0.013, 12, 10]} />
          <meshBasicMaterial color="#ffe2b0" toneMapped={false} />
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
      <PosterPrint />
      <CalendarSheet />
      <BoardSheet />
      <ArtPrint />
      <SketchPage />
      <StringLights />
    </>
  );
}
