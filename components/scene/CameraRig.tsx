'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { VIEWS, type ViewId } from '@/lib/content';
import { useStudio } from './StudioContext';

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const DURATION = 1.5; // seconds per camera move
// Opening shot: close on the monitor while the name types, then glide out to the studio.
const INTRO_POSE = { p: [-0.3, 1.17, 0.8] as [number, number, number], t: [-0.3, 1.17, 0.2] as [number, number, number], s: [0, 0, 0] as [number, number, number] };
export const INTRO_HOLD = 1.9;  // seconds on the monitor
export const INTRO_GLIDE = 3.3; // seconds gliding out

/* Flies the camera between the stops in VIEWS, with a small arc and a gentle mouse parallax. */
export function CameraRig() {
  const { view, phase, introStart, resetTick, onTurn } = useStudio();
  const { camera, size, pointer, gl } = useThree();
  const calm = useMemo(() => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const wide = size.width > 900;
  const phone = size.width <= 600;

  // The Studio view is a standpoint you look around from, so it skips the screen-size framing adjustments.
  const target = (id: ViewId) => (id === 'overview' ? { p: new THREE.Vector3(...VIEWS.overview.p), t: new THREE.Vector3(...VIEWS.overview.t) } : pose(VIEWS[id], false));
  const pose = (v: { p: [number, number, number]; t: [number, number, number]; s: [number, number, number] }, isOverview: boolean, intro = false) => {
    const s = new THREE.Vector3(...(wide ? v.s : [0, 0, 0]));
    const p = new THREE.Vector3(...v.p), t = new THREE.Vector3(...v.t);
    // On phones the glass sheet covers the lower part of the screen, so lower the camera:
    // the object then sits in the visible gap between the header and the sheet.
    // On tall screens, step back from close-ups so the whole object fits the narrow view.
    const aspect = size.width / size.height;
    if (intro && aspect < 0.8) p.sub(t).multiplyScalar(Math.min(4, 1.5 / aspect)).add(t); // whole monitor in frame
    else if (aspect < 0.8 && !isOverview) p.sub(t).multiplyScalar(Math.min(1.8, 0.75 / aspect)).add(t);
    if (phone && !intro) s.y -= p.distanceTo(t) * 0.2;
    return { p: p.add(s), t: t.add(s) };
  };

  const state = useRef({ cp: target(view).p, ct: target(view).t, from: null as null | { p: THREE.Vector3; t: THREE.Vector3 }, dest: target(view), t0: 0 });
  const par = useRef(new THREE.Vector2());
  // Studio view: once the camera has arrived, drag-to-look controls take over until another view is chosen.
  const [lookActive, setLookActive] = useState(false);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);
  const dragging = useRef(false);
  // Cursor: open hand where you can drag to look, closed hand while dragging, pointing hand over
  // anything clickable (hovered objects set the page cursor to 'pointer').
  useFrame(() => {
    const c = dragging.current ? 'grabbing' : document.body.style.cursor === 'pointer' ? 'pointer' : lookActive ? 'grab' : '';
    if (gl.domElement.style.cursor !== c) gl.domElement.style.cursor = c;
  });
  useEffect(() => () => { gl.domElement.style.cursor = ''; }, [gl]);

  // Wider field of view on narrow screens so the room still fits.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const a = size.width / size.height;
    cam.fov = view === 'overview' ? (a < 1 ? 78 : 62) : a < 1 ? 60 : a < 1.3 ? 50 : 42;
    cam.updateProjectionMatrix();
  }, [camera, size, view]);

  // Start a move whenever the view (or screen width class) changes.
  useEffect(() => {
    const s = state.current;
    if (lookActive) {
      // leaving the look-around (or resetting it): start the move from wherever the visitor turned to
      s.cp.copy(camera.position);
      s.ct.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()));
      setLookActive(false);
    }
    s.dest = target(view);
    if (phase !== 'ready') return; // the intro drives the camera; the move starts once it's done
    if (calm) { s.cp.copy(s.dest.p); s.ct.copy(s.dest.t); s.from = null; }
    else { s.from = { p: s.cp.clone(), t: s.ct.clone() }; s.t0 = performance.now() / 1000; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, wide, phone, size.width, size.height, phase, resetTick]);

  useFrame(() => {
    const s = state.current;
    if (lookActive) return; // the drag controls are driving
    if (phase !== 'ready') {
      const e = phase === 'intro' ? performance.now() / 1000 - introStart : 0;
      const A = pose(INTRO_POSE, false, true), B = target('overview');
      const k = ease(Math.min(1, Math.max(0, (e - INTRO_HOLD) / INTRO_GLIDE)));
      s.cp.lerpVectors(A.p, B.p, k);
      s.ct.lerpVectors(A.t, B.t, k);
      s.cp.y += Math.sin(Math.PI * k) * 0.35;
      s.cp.z += Math.sin(e * 0.6) * 0.01 * (1 - k); // a breath of movement while holding
      s.from = null;
      camera.position.copy(s.cp);
      camera.lookAt(s.ct);
      return;
    }
    if (s.from) {
      const k = Math.min(1, (performance.now() / 1000 - s.t0) / DURATION);
      const e = ease(k);
      s.cp.lerpVectors(s.from.p, s.dest.p, e);
      s.ct.lerpVectors(s.from.t, s.dest.t, e);
      s.cp.y += Math.sin(Math.PI * e) * 0.18;
      if (k === 1) s.from = null;
    }
    if (view === 'overview' && !s.from && s.cp.distanceTo(s.dest.p) < 0.05) {
      // arrived at the Studio standpoint: hand over to the drag controls, pivoting just in front of the camera
      camera.position.copy(s.cp);
      lookTarget.copy(s.ct).sub(s.cp).normalize().multiplyScalar(0.05).add(s.cp);
      camera.lookAt(lookTarget);
      setLookActive(true);
      return;
    }
    if (!calm) par.current.lerp(pointer, 0.05);
    const amt = view === 'overview' ? 0 : 0.025;
    camera.position.set(s.cp.x + par.current.x * amt, s.cp.y + par.current.y * amt * 0.5, s.cp.z);
    camera.lookAt(s.ct);
  });

  return lookActive ? (
    <OrbitControls
      target={lookTarget}
      enableZoom={false}
      enablePan={false}
      rotateSpeed={-0.35} // drag the room the way you'd drag a photo
      enableDamping
      onStart={() => { dragging.current = true; onTurn(); }}
      onEnd={() => { dragging.current = false; }}
      dampingFactor={0.08}
      minPolarAngle={Math.PI * 0.2}
      maxPolarAngle={Math.PI * 0.8}
    />
  ) : null;
}
