'use client';
import { useMemo } from 'react';
import * as THREE from 'three';
import { Box, Cyl, useCanvasTexture, useImage, Hotspot } from './helpers';
import { useStudio } from './StudioContext';
import { PROJECTS } from '@/lib/content';
import { drawArt, drawBoard, drawCalendar, drawFloor, drawGrain, drawLaptop, drawPoster, drawScreen } from '@/lib/draw';

const HALF_PI = Math.PI / 2;
/** Where the low 'window' sun comes from, and where it points. Blinds.tsx sits between the two. */
export const SUN: [number, number, number] = [2.5, 2.8, 3.9];
export const SUN_TARGET: [number, number, number] = [-0.5, 1.6, 0];

/* Floor, two walls, skirting and crown moulding. Left wall is the plane z = 0, right wall is x = 1.6. */
export function Room() {
  const floor = useCanvasTexture(1024, 1024, drawFloor);
  useMemo(() => {
    floor.wrapS = floor.wrapT = THREE.RepeatWrapping;
    floor.repeat.set(5, 5);
  }, [floor]);
  return (
    <group>
      <mesh rotation={[-HALF_PI, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial map={floor} roughness={0.75} />
      </mesh>
      <mesh position={[-1.7, 1.6, 0]} receiveShadow>
        <planeGeometry args={[6.6, 3.2]} />
        <meshStandardMaterial color="#3b3e41" roughness={0.95} />
      </mesh>
      <mesh position={[1.6, 1.6, 2]} rotation={[0, -HALF_PI, 0]} receiveShadow>
        <planeGeometry args={[4, 3.2]} />
        <meshStandardMaterial color="#e6d2c6" roughness={0.95} />
      </mesh>
      <Box size={[6.6, 0.1, 0.02]} position={[-1.7, 0.05, 0.01]} color="#f2ede8" />
      <Box size={[0.02, 0.1, 4]} position={[1.59, 0.05, 2]} color="#f2ede8" />
      <Box size={[0.08, 0.1, 4]} position={[1.56, 3.0, 2]} color="#f2ede8" />
      <Box size={[6.6, 0.08, 0.08]} position={[-1.7, 3.04, 0.04]} color="#f2ede8" />
    </group>
  );
}

/* Standing desk with oak top. */
export function Desk() {
  const grain = useCanvasTexture(512, 256, drawGrain);
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1d1d1e', roughness: 0.5, metalness: 0.4 }), []);
  return (
    <group>
      <mesh position={[-0.35, 0.75, 0.4]} castShadow receiveShadow>
        <boxGeometry args={[3.7, 0.04, 0.8]} />
        <meshStandardMaterial map={grain} roughness={0.5} />
      </mesh>
      {[-2.05, 1.35].map((x) => (
        <group key={x}>
          <Box size={[0.08, 0.71, 0.08]} position={[x, 0.375, 0.4]} material={frame} />
          <Box size={[0.08, 0.03, 0.72]} position={[x, 0.015, 0.4]} material={frame} />
        </group>
      ))}
      <Box size={[3.3, 0.05, 0.06]} position={[-0.35, 0.7, 0.4]} material={frame} />
      <Box size={[0.12, 0.02, 0.06]} position={[1.2, 0.735, 0.79]} color="#111" />
    </group>
  );
}

/* Monitor whose screen shows the current project. */
export function Monitor() {
  const { project } = useStudio();
  const p = PROJECTS[project];
  const img = useImage(p.image);
  const screen = useCanvasTexture(1024, 490, drawScreen(p, img), [project, img]);
  return (
    <group>
      <Hotspot to="work" label="Work">
        <Box size={[0.96, 0.48, 0.03]} position={[-0.3, 1.17, 0.2]} color="#141516" roughness={0.4} />
        <mesh position={[-0.3, 1.17, 0.2155]}>
          <planeGeometry args={[0.92, 0.44]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </Hotspot>
      <Box size={[0.06, 0.3, 0.04]} position={[-0.3, 0.92, 0.16]} color="#1d1d1e" metalness={0.4} roughness={0.5} />
      <Box size={[0.3, 0.015, 0.2]} position={[-0.3, 0.777, 0.2]} color="#1d1d1e" metalness={0.4} roughness={0.5} />
      {/* light bar + webcam */}
      <Box size={[0.5, 0.03, 0.04]} position={[-0.25, 1.43, 0.2]} color="#8b8e92" metalness={0.7} roughness={0.35} />
      <Box size={[0.09, 0.05, 0.05]} position={[-0.66, 1.435, 0.21]} color="#202122" />
      <Cyl args={[0.016, 0.016, 0.01]} position={[-0.66, 1.435, 0.237]} rotation={[HALF_PI, 0, 0]} color="#5b8fd6" roughness={0.2} />
      <pointLight color="#ffd7a3" intensity={1.6} distance={2.4} decay={2} position={[-0.25, 1.38, 0.42]} />
    </group>
  );
}

export function Laptop() {
  const tex = useCanvasTexture(512, 320, drawLaptop);
  return (
    <group>
      <Hotspot to="work" label="Work">
        <group position={[-1.45, 0.86, 0.42]} rotation={[0.2, 0.25, 0]}>
          <Box size={[0.5, 0.016, 0.34]} position={[0, 0, 0]} color="#8d9094" metalness={0.6} roughness={0.4} />
          <group position={[0, 0.008, -0.17]} rotation={[-0.25, 0, 0]}>
            <Box size={[0.5, 0.32, 0.01]} position={[0, 0.16, 0]} color="#8d9094" metalness={0.6} roughness={0.4} />
            <mesh position={[0, 0.165, 0.0055]}>
              <planeGeometry args={[0.46, 0.29]} />
              <meshBasicMaterial map={tex} toneMapped={false} />
            </mesh>
          </group>
        </group>
      </Hotspot>
      <Box size={[0.04, 0.1, 0.25]} position={[-1.62, 0.8, 0.42]} rotation={[0, 0.25, 0]} color="#1d1d1e" />
      <Box size={[0.04, 0.1, 0.25]} position={[-1.27, 0.8, 0.33]} rotation={[0, 0.25, 0]} color="#1d1d1e" />
    </group>
  );
}

/* Keyboard, mouse and the small things on the desk. */
export function DeskItems() {
  const keys = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 15; c++) out.push([-0.496 + c * 0.028, 0.795, 0.505 + r * 0.028]);
    return out;
  }, []);
  const keyGeo = useMemo(() => new THREE.BoxGeometry(0.022, 0.008, 0.022), []);
  const keyMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a3b3e', roughness: 0.6 }), []);
  return (
    <group>
      <Box size={[0.44, 0.022, 0.14]} position={[-0.3, 0.781, 0.56]} color="#2b2c2e" roughness={0.6} />
      {keys.map((k, i) => (
        <mesh key={i} position={k} geometry={keyGeo} material={keyMat} castShadow />
      ))}
      <Box size={[0.44, 0.018, 0.06]} position={[-0.3, 0.779, 0.66]} color="#2b2c2e" roughness={0.6} />
      <Box size={[0.34, 0.004, 0.27]} position={[0.32, 0.772, 0.52]} color="#181818" roughness={0.9} />
      <mesh position={[0.34, 0.786, 0.52]} scale={[1.1, 0.6, 1.7]} castShadow>
        <sphereGeometry args={[0.03, 20, 14]} />
        <meshStandardMaterial color="#3d3f42" roughness={0.45} />
      </mesh>
      <Cyl args={[0.004, 0.004, 0.17]} position={[-0.8, 0.786, 0.62]} rotation={[0, 0.9, HALF_PI]} color="#e9572b" />
      <Box size={[0.05, 0.022, 0.04]} position={[-0.95, 0.782, 0.22]} color="#f5f5f5" roughness={0.3} />
      <Cyl args={[0.022, 0.022, 0.09]} position={[0.72, 0.815, 0.1]} color="#6e3a14" roughness={0.25} />
      <Cyl args={[0.012, 0.012, 0.02]} position={[0.72, 0.87, 0.1]} color="#222" />
      <Box size={[0.11, 0.012, 0.11]} position={[-0.75, 0.776, 0.25]} color="#202020" />
      <Box size={[0.008, 0.14, 0.09]} position={[-0.72, 0.84, 0.22]} rotation={[0, 0, -0.4]} color="#202020" />
      <Box size={[0.3, 0.14, 0.1]} position={[0.45, 0.84, 0.12]} color="#f1efea" roughness={0.6} />
    </group>
  );
}

export function Poster() {
  const tex = useCanvasTexture(600, 800, drawPoster);
  return (
    <Hotspot to="about" label="About me">
      <Box size={[0.72, 0.92, 0.03]} position={[0.12, 1.86, 0.016]} color="#151515" roughness={0.5} />
      <mesh position={[0.12, 1.86, 0.032]} receiveShadow>
        <planeGeometry args={[0.66, 0.86]} />
        <meshStandardMaterial color="#eeebe6" roughness={0.9} />
      </mesh>
      <mesh position={[0.12, 1.86, 0.034]} receiveShadow>
        <planeGeometry args={[0.42, 0.56]} />
        <meshStandardMaterial map={tex} roughness={0.7} />
      </mesh>
    </Hotspot>
  );
}

function Cubby({ x, y, s }: { x: number; y: number; s: number }) {
  const d = 0.16;
  const c = '#4b4e51';
  return (
    <group>
      <Box size={[s, 0.025, d]} position={[x, y - s / 2, d / 2]} color={c} roughness={0.7} />
      <Box size={[s, 0.025, d]} position={[x, y + s / 2, d / 2]} color={c} roughness={0.7} />
      <Box size={[0.025, s, d]} position={[x - s / 2, y, d / 2]} color={c} roughness={0.7} />
      <Box size={[0.025, s, d]} position={[x + s / 2, y, d / 2]} color={c} roughness={0.7} />
    </group>
  );
}

/* Square shelves on the left wall and the two shelves on the right wall. Plants are in Plants.tsx. */
export function Shelves() {
  const art = useCanvasTexture(300, 400, drawArt);
  const capColors = ['#d8d4cc', '#9c9a96', '#c9473a', '#2f8f9a', '#2f5d8a', '#e6b33c'];
  const caps = useMemo(() => {
    const out: { p: [number, number, number]; c: string }[] = [];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 10; c++)
        out.push({ p: [1.555 - r * 0.004, 1.875 + r * 0.027, 1.475 + c * 0.029], c: capColors[(r * 3 + c * 7 + (c === 9 ? 2 : 0)) % 6] });
    return out;
  }, []);
  return (
    <group>
      <Cubby x={-1.75} y={1.6} s={0.3} />
      <Cubby x={-1.25} y={2.1} s={0.32} />
      <Cubby x={-0.6} y={2.45} s={0.34} />
      {['#c94f3a', '#e6dccf', '#2f5d8a', '#d9a23a'].map((c, i) => (
        <Box key={c} size={[0.035, 0.18 - i * 0.015, 0.12]} position={[-1.84 + i * 0.04, 1.54 - i * 0.007, 0.08]} color={c} />
      ))}
      <Cyl args={[0.08, 0.06, 0.13]} position={[-1.25, 2.0, 0.1]} color="#262626" />
      <Cyl args={[0.08, 0.06, 0.13]} position={[-0.6, 2.6, 0.1]} color="#262626" />

      {/* right wall */}
      <Box size={[0.17, 0.03, 0.72]} position={[1.515, 2.15, 0.75]} color="#1e1e1f" roughness={0.5} />
      <Box size={[0.03, 0.12, 0.44]} position={[1.57, 2.23, 0.62]} rotation={[0, 0, 0.12]} color="#1a1b1d" />
      <Cyl args={[0.055, 0.045, 0.1]} position={[1.52, 2.215, 1.0]} color="#f2ede8" />
      <Box size={[0.15, 0.03, 0.62]} position={[1.525, 1.84, 1.56]} color="#1e1e1f" roughness={0.5} />
      <Box size={[0.025, 0.13, 0.34]} position={[1.575, 1.92, 1.62]} rotation={[0, 0, 0.15]} color="#2a2b2e" />
      {caps.map((k, i) => (
        <mesh key={i} position={k.p} rotation={[0, 0, 0.15]}>
          <boxGeometry args={[0.01, 0.022, 0.022]} />
          <meshStandardMaterial color={k.c} roughness={0.6} />
        </mesh>
      ))}
      <Cyl args={[0.05, 0.04, 0.09]} position={[1.52, 1.9, 1.33]} color="#f2ede8" />
      <Box size={[0.02, 0.48, 0.36]} position={[1.585, 1.6, 0.38]} color="#1a1a1a" />
      <mesh position={[1.574, 1.6, 0.38]} rotation={[0, -HALF_PI, 0]}>
        <planeGeometry args={[0.34, 0.46]} />
        <meshStandardMaterial map={art} roughness={0.8} />
      </mesh>
    </group>
  );
}

export function Calendar() {
  const tex = useCanvasTexture(620, 720, drawCalendar);
  return (
    <group>
      <Hotspot to="contact" label="Contact">
        <mesh position={[1.592, 1.25, 1.25]} rotation={[0, -HALF_PI, 0]} receiveShadow>
          <planeGeometry args={[0.62, 0.72]} />
          <meshStandardMaterial map={tex} roughness={0.85} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.3} />
        </mesh>
      </Hotspot>
      <Box size={[0.03, 0.06, 0.03]} position={[1.58, 1.65, 1.25]} color="#f2ede8" />
    </group>
  );
}

export function Board() {
  const tex = useCanvasTexture(1300, 950, drawBoard);
  return (
    <Hotspot to="process" label="My process">
      <Box size={[1.36, 1.0, 0.025]} position={[-2.75, 1.55, 0.013]} color="#b9bfc3" metalness={0.5} roughness={0.3} />
      <mesh position={[-2.75, 1.55, 0.027]} receiveShadow>
        <planeGeometry args={[1.3, 0.95]} />
        <meshStandardMaterial map={tex} roughness={0.35} />
      </mesh>
    </Hotspot>
  );
}

export function Lights() {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(...SUN_TARGET);
    return o;
  }, []);
  return (
    <>
      <hemisphereLight args={['#ffe9d2', '#3d2c22', 0.85]} />
      <primitive object={target} />
      <directionalLight
        target={target}
        color="#ffc98f"
        intensity={3.1}
        position={SUN}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-3.8}
        shadow-camera-right={3}
        shadow-camera-top={2.6}
        shadow-camera-bottom={-1.6}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight color="#b9c6ff" intensity={0.3} position={[-3, 2, 4]} />
    </>
  );
}
