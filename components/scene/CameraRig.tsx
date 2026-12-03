'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { VIEWS, type ViewId } from '@/lib/content';
import { useStudio } from './StudioContext';

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const DURATION = 1.5; // seconds per camera move

/* Flies the camera between the stops in VIEWS, with a small arc and a gentle mouse parallax. */
export function CameraRig() {
  const { view } = useStudio();
  const { camera, size, pointer } = useThree();
  const calm = useMemo(() => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const wide = size.width > 900;
  const phone = size.width <= 600;

  const target = (id: ViewId) => {
    const v = VIEWS[id];
    const s = new THREE.Vector3(...(wide ? v.s : [0, 0, 0]));
    const p = new THREE.Vector3(...v.p), t = new THREE.Vector3(...v.t);
    // On phones the glass sheet covers the lower part of the screen, so lower the camera:
    // the object then sits in the visible gap between the header and the sheet.
    // On tall screens, step back from close-ups so the whole object fits the narrow view.
    const aspect = size.width / size.height;
    if (aspect < 0.8 && id !== 'overview') p.sub(t).multiplyScalar(Math.min(1.8, 0.75 / aspect)).add(t);
    if (phone) s.y -= p.distanceTo(t) * 0.2;
    return { p: p.add(s), t: t.add(s) };
  };

  const state = useRef({ cp: target(view).p, ct: target(view).t, from: null as null | { p: THREE.Vector3; t: THREE.Vector3 }, dest: target(view), t0: 0 });
  const par = useRef(new THREE.Vector2());

  // Wider field of view on narrow screens so the room still fits.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const a = size.width / size.height;
    cam.fov = a < 1 ? 60 : a < 1.3 ? 50 : 42;
    cam.updateProjectionMatrix();
  }, [camera, size]);

  // Start a move whenever the view (or screen width class) changes.
  useEffect(() => {
    const s = state.current;
    s.dest = target(view);
    if (calm) { s.cp.copy(s.dest.p); s.ct.copy(s.dest.t); s.from = null; }
    else { s.from = { p: s.cp.clone(), t: s.ct.clone() }; s.t0 = performance.now() / 1000; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, wide, phone, size.width, size.height]);

  useFrame(() => {
    const s = state.current;
    if (s.from) {
      const k = Math.min(1, (performance.now() / 1000 - s.t0) / DURATION);
      const e = ease(k);
      s.cp.lerpVectors(s.from.p, s.dest.p, e);
      s.ct.lerpVectors(s.from.t, s.dest.t, e);
      s.cp.y += Math.sin(Math.PI * e) * 0.18;
      if (k === 1) s.from = null;
    }
    if (!calm) par.current.lerp(pointer, 0.05);
    const amt = view === 'overview' ? 0.18 : 0.025;
    camera.position.set(s.cp.x + par.current.x * amt, s.cp.y + par.current.y * amt * 0.5, s.cp.z);
    camera.lookAt(s.ct);
  });

  return null;
}
