'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { seeded } from '@/lib/draw';

type Leaf = { p: [number, number, number]; r: [number, number, number]; s: number; c: THREE.Color };
type Blade = { p: [number, number, number]; r: [number, number, number]; h: number; c: THREE.Color };

/* Generates every ivy leaf and grass blade once, from a fixed seed, so the room looks the same on every visit. */
function grow() {
  const rnd = seeded(11);
  const leaves: Leaf[] = [];
  const blades: Blade[] = [];
  const wide: Blade[] = [];

  const tuft = (x: number, y: number, z: number, n: number, h: number, sx: number, sz: number) => {
    for (let i = 0; i < n; i++)
      blades.push({
        p: [x + (rnd() - 0.5) * sx, y, z + (rnd() - 0.5) * sz],
        r: [(rnd() - 0.5) * 0.35, rnd() * 3, (rnd() - 0.5) * 0.35],
        h: h * (0.7 + rnd() * 0.45),
        c: new THREE.Color().setHSL(0.27 + rnd() * 0.06, 0.45, 0.25 + rnd() * 0.15),
      });
  };

  // A trailing strand. On the left wall it drifts along x; on the right wall ('x') it drifts along z.
  const vine = (x: number, y: number, z: number, len: number, drift: number, rightWall = false) => {
    const ph = rnd() * 6;
    let px = x, py = y, pz = z;
    for (let i = 0; i < len; i++) {
      py -= 0.035;
      if (rightWall) { pz += Math.sin(i * 0.45 + ph) * 0.012 + drift; px = 1.54 - rnd() * 0.05; }
      else { px += Math.sin(i * 0.45 + ph) * 0.012 + drift; pz = 0.04 + rnd() * 0.07; }
      leaves.push({
        p: [px, py, pz],
        r: [rnd() * 0.6 - 0.3, (rnd() - 0.5) * 1.4 + (rightWall ? -Math.PI / 2 : 0), (rnd() - 0.5) * 1.2 + Math.PI],
        s: 0.75 + rnd() * 0.5,
        c: new THREE.Color().setHSL(0.33 + rnd() * 0.05, 0.45 + rnd() * 0.2, 0.22 + rnd() * 0.12),
      });
    }
  };

  tuft(0.45, 0.9, 0.12, 140, 0.36, 0.26, 0.07); // desk planter
  tuft(-1.25, 2.06, 0.1, 110, 0.32, 0.1, 0.1); // cubby pot
  for (let i = 0; i < 9; i++) vine(-0.6 + (rnd() - 0.5) * 0.25, 2.66, 0.12, 10 + Math.floor(rnd() * 14), (rnd() - 0.5) * 0.02);
  for (let i = 0; i < 6; i++) vine(-0.45 + (rnd() - 0.3) * 0.2, 2.62, 0.1, 6 + Math.floor(rnd() * 8), 0.004);
  tuft(1.52, 2.26, 1.0, 40, 0.1, 0.06, 0.06); // right shelf succulent
  for (let i = 0; i < 12; i++) vine(1.52, 2.15, 0.62 + (rnd() - 0.5) * 0.22, 6 + Math.floor(rnd() * 7), (rnd() - 0.5) * 0.01, true);
  tuft(1.52, 1.94, 1.33, 30, 0.09, 0.05, 0.05);
  // tall snake plant in the corner
  for (let i = 0; i < 26; i++)
    wide.push({
      p: [1.18 + (rnd() - 0.5) * 0.18, 0.37, 2.1 + (rnd() - 0.5) * 0.18],
      r: [(rnd() - 0.5) * 0.3, rnd() * 3.2, (rnd() - 0.5) * 0.3],
      h: 0.55 + rnd() * 0.5,
      c: new THREE.Color().setHSL(0.3 + rnd() * 0.05, 0.4 + rnd() * 0.15, 0.17 + rnd() * 0.12),
    });
  return { leaves, blades, wide };
}

export function Plants() {
  const { leaves, blades, wide } = useMemo(grow, []);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const bladeRef = useRef<THREE.InstancedMesh>(null);
  const wideRef = useRef<THREE.InstancedMesh>(null);

  const leafGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    [[-0.5, 0.4], [-0.28, 0.52], [-0.34, 0.9], [0, 0.72], [0.34, 0.9], [0.28, 0.52], [0.5, 0.4]].forEach(([x, y]) => s.lineTo(x, y));
    s.closePath();
    const g = new THREE.ShapeGeometry(s);
    g.scale(0.075, 0.075, 0.075);
    return g;
  }, []);
  const bladeGeo = useMemo(() => new THREE.BoxGeometry(0.006, 1, 0.003).translate(0, 0.5, 0), []);
  const wideGeo = useMemo(() => new THREE.CylinderGeometry(0.004, 0.03, 1, 4, 1).scale(1, 1, 0.25).translate(0, 0.5, 0), []);
  const leafMat = useMemo(() => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55 }), []);
  const bladeMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.7 }), []);

  useLayoutEffect(() => {
    const d = new THREE.Object3D();
    leaves.forEach((l, i) => {
      d.position.set(...l.p); d.rotation.set(...l.r); d.scale.setScalar(l.s); d.updateMatrix();
      leafRef.current!.setMatrixAt(i, d.matrix);
      leafRef.current!.setColorAt(i, l.c);
    });
    blades.forEach((b, i) => {
      d.position.set(...b.p); d.rotation.set(...b.r); d.scale.set(1, b.h, 1); d.updateMatrix();
      bladeRef.current!.setMatrixAt(i, d.matrix);
      bladeRef.current!.setColorAt(i, b.c);
    });
    wide.forEach((b, i) => {
      d.position.set(...b.p); d.rotation.set(...b.r); d.scale.set(1, b.h, 1); d.updateMatrix();
      wideRef.current!.setMatrixAt(i, d.matrix);
      wideRef.current!.setColorAt(i, b.c);
    });
    for (const m of [leafRef.current!, bladeRef.current!, wideRef.current!]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }
  }, [leaves, blades, wide]);

  return (
    <>
      <instancedMesh ref={leafRef} args={[leafGeo, leafMat, leaves.length]} castShadow />
      <instancedMesh ref={bladeRef} args={[bladeGeo, bladeMat, blades.length]} castShadow />
      <instancedMesh ref={wideRef} args={[wideGeo, bladeMat, wide.length]} castShadow />
      {/* terracotta floor pot */}
      <mesh position={[1.18, 0.19, 2.1]} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.13, 0.38, 28]} />
        <meshStandardMaterial color="#b8673f" roughness={0.85} />
      </mesh>
    </>
  );
}
