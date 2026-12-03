'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Box, Cyl, Hotspot, useCanvasTexture, useImage } from './helpers';
import { useStudio } from './StudioContext';
import { SUN, SUN_TARGET } from './Room';
import { POLAROIDS, PROJECTS } from '@/lib/content';
import { drawPolaroid, drawRug, drawSketchbook } from '@/lib/draw';

type V3 = [number, number, number];
const noRaycast = () => null;

/* A thin cylinder from point a to point b (lamp arms, the string-light wire). */
function Rod({ a, b, r, color, metal = 0.6 }: { a: V3; b: V3; r: number; color: string; metal?: number }) {
  const { pos, quat, len } = useMemo(() => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    return {
      pos: A.clone().add(B).multiplyScalar(0.5),
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
      len: d.length(),
    };
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat} castShadow>
      <cylinderGeometry args={[r, r, len, 12]} />
      <meshStandardMaterial color={color} metalness={metal} roughness={0.35} />
    </mesh>
  );
}

/**
 * Venetian blinds you never see: slats that only cast shadows, placed between the sun and the room,
 * so warm stripes of light fall across the walls and desk.
 */
export function Blinds() {
  const ref = useRef<THREE.Group>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), []);
  const pos = useMemo(() => {
    const s = new THREE.Vector3(...SUN), t = new THREE.Vector3(...SUN_TARGET);
    return s.clone().add(t.sub(s).multiplyScalar(0.3)).toArray() as V3;
  }, []);
  useLayoutEffect(() => { ref.current?.lookAt(...SUN); }, []);
  const slats = Array.from({ length: 19 }, (_, i) => -0.7 + i * 0.078);
  return (
    <group ref={ref} position={pos}>
      {slats.map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0.5, 0, 0]} material={mat} castShadow raycast={noRaycast}>
          <boxGeometry args={[1.6, 0.04, 0.01]} />
        </mesh>
      ))}
      {/* window mullion */}
      <mesh position={[0.15, 0, 0]} material={mat} castShadow raycast={noRaycast}>
        <boxGeometry args={[0.05, 1.6, 0.02]} />
      </mesh>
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
        <mesh position={[0, -0.095, 0]} castShadow>
          <planeGeometry args={[0.15, 0.176]} />
          <meshStandardMaterial map={tex} roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
      </Hotspot>
      <Box size={[0.012, 0.03, 0.008]} position={[0, 0, 0.004]} color="#c9a46a" roughness={0.5} />
    </group>
  );
}

/* Warm string lights across the left wall, with project polaroids pegged on. */
export function StringLights() {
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
        <meshStandardMaterial color="#1a1a1a" roughness={0.6} />
      </mesh>
      {bulbs.map((b, i) => (
        <mesh key={i} position={[b[0], b[1] - 0.02, b[2] + 0.01]}>
          <sphereGeometry args={[0.013, 12, 10]} />
          <meshStandardMaterial color="#ffd9a0" emissive="#ffb85c" emissiveIntensity={4} toneMapped={false} />
        </mesh>
      ))}
      {POLAROIDS.map((pi, i) => {
        const [x, y, z] = at(spots[i]);
        return <Polaroid key={pi} index={pi} position={[x, y - 0.004, z + 0.005]} tilt={(i % 2 ? 1 : -1) * (0.04 + (i % 3) * 0.03)} />;
      })}
      <pointLight color="#ffb35c" intensity={0.9} distance={2.2} decay={2} position={[-2.5, 2.45, 0.45]} />
    </group>
  );
}

/* Architect's desk lamp with a warm pool of light. */
export function DeskLamp() {
  const target = useMemo(() => { const o = new THREE.Object3D(); o.position.set(0.78, 0.77, 0.42); return o; }, []);
  const base: V3 = [1.22, 0.79, 0.24], elbow: V3 = [1.12, 1.18, 0.22], head: V3 = [0.9, 1.25, 0.32];
  return (
    <group>
      <Cyl args={[0.07, 0.075, 0.022]} position={[1.22, 0.781, 0.24]} color="#1c1c1d" roughness={0.4} />
      <Rod a={base} b={elbow} r={0.008} color="#1c1c1d" />
      <Rod a={elbow} b={head} r={0.008} color="#1c1c1d" />
      <mesh position={elbow}>
        <sphereGeometry args={[0.014, 12, 10]} />
        <meshStandardMaterial color="#1c1c1d" metalness={0.6} roughness={0.3} />
      </mesh>
      <group position={head} rotation={[0.35, 0, -0.55]}>
        <mesh position={[0, -0.05, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.085, 0.12, 24, 1, true]} />
          <meshStandardMaterial color="#1c1c1d" side={THREE.DoubleSide} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.07, 0]}>
          <sphereGeometry args={[0.025, 14, 12]} />
          <meshStandardMaterial color="#fff2d6" emissive="#ffd39a" emissiveIntensity={6} toneMapped={false} />
        </mesh>
      </group>
      <primitive object={target} />
      <spotLight position={[0.86, 1.17, 0.34]} target={target} color="#ffc47a" intensity={4} distance={3} angle={0.75} penumbra={0.7} decay={2} />
    </group>
  );
}

export function Rug() {
  const tex = useCanvasTexture(1024, 680, drawRug);
  return (
    <mesh position={[-0.35, 0.004, 1.35]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[2.6, 1.7]} />
      <meshStandardMaterial map={tex} roughness={1} />
    </mesh>
  );
}

/* Office chair, pushed back and turned slightly, as if someone just stood up. */
export function Chair() {
  const fabric = '#2b2d31', metal = '#18181a';
  return (
    <group position={[0.3, 0, 1.3]} rotation={[0, -0.45, 0]}>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <Box size={[0.025, 0.025, 0.3]} position={[0, 0.07, 0.15]} color={metal} metalness={0.5} roughness={0.4} />
            <mesh position={[0, 0.03, 0.29]} castShadow>
              <sphereGeometry args={[0.025, 10, 8]} />
              <meshStandardMaterial color="#111" roughness={0.5} />
            </mesh>
          </group>
        );
      })}
      <Cyl args={[0.025, 0.03, 0.34]} position={[0, 0.25, 0]} color={metal} roughness={0.3} />
      <Box size={[0.5, 0.08, 0.48]} position={[0, 0.46, 0]} color={fabric} roughness={0.9} />
      <Box size={[0.06, 0.32, 0.04]} position={[0, 0.62, 0.22]} color={metal} />
      <Box size={[0.46, 0.5, 0.06]} position={[0, 0.9, 0.26]} rotation={[-0.12, 0, 0]} color={fabric} roughness={0.9} />
      {[-0.26, 0.26].map((x) => (
        <group key={x}>
          <Box size={[0.025, 0.2, 0.025]} position={[x, 0.58, 0.02]} color={metal} />
          <Box size={[0.06, 0.025, 0.24]} position={[x, 0.69, 0.0]} color="#1b1b1d" />
        </group>
      ))}
    </group>
  );
}

/* Sketchbook, drawing tablet and a mug: the working clutter of a designer's desk. */
export function DeskExtras() {
  const sketch = useCanvasTexture(768, 330, drawSketchbook);
  return (
    <group>
      <group position={[-0.86, 0.774, 0.6]} rotation={[0, 0.18, 0]}>
        <Box size={[0.34, 0.006, 0.15]} position={[0, 0, 0]} color="#2a2a2a" />
        <mesh position={[0, 0.0045, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.33, 0.142]} />
          <meshStandardMaterial map={sketch} roughness={0.9} />
        </mesh>
      </group>
      {/* drawing tablet + pen */}
      <Box size={[0.3, 0.01, 0.2]} position={[0.86, 0.775, 0.48]} rotation={[0, -0.12, 0]} color="#1c1c1e" roughness={0.5} />
      <mesh position={[0.86, 0.7805, 0.48]} rotation={[-Math.PI / 2, 0, 0.12]}>
        <planeGeometry args={[0.22, 0.14]} />
        <meshStandardMaterial color="#2a2b2e" roughness={0.3} />
      </mesh>
      <Cyl args={[0.005, 0.004, 0.15]} position={[0.95, 0.787, 0.56]} rotation={[0, -0.6, Math.PI / 2]} color="#111" roughness={0.3} />
      {/* mug */}
      <Cyl args={[0.04, 0.036, 0.1]} position={[1.16, 0.82, 0.6]} color="#ffd84a" roughness={0.35} />
      <mesh position={[1.205, 0.82, 0.6]} rotation={[0, 0, 0]} castShadow>
        <torusGeometry args={[0.024, 0.007, 8, 16]} />
        <meshStandardMaterial color="#ffd84a" roughness={0.35} />
      </mesh>
      <mesh position={[1.16, 0.866, 0.6]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.034, 20]} />
        <meshStandardMaterial color="#3a1f10" roughness={0.2} />
      </mesh>
    </group>
  );
}
