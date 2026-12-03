'use client';
import { useEffect, useMemo, type ReactNode } from 'react';
import { useCursor } from '@react-three/drei';
import { useState } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import type { Draw } from '@/lib/draw';
import type { ViewId } from '@/lib/content';
import { useStudio } from './StudioContext';

type V3 = [number, number, number];

/** A box that casts and receives shadows. Pass `color` or `material`. */
export function Box({
  size, position, rotation, color = '#888', material, roughness = 0.8, metalness = 0, visible = true,
}: {
  size: V3; position: V3; rotation?: V3; color?: string; material?: THREE.Material;
  roughness?: number; metalness?: number; visible?: boolean;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow visible={visible} material={material}>
      <boxGeometry args={size} />
      {!material && <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />}
    </mesh>
  );
}

export function Cyl({
  args, position, rotation, color, roughness = 0.6,
}: { args: [number, number, number]; position: V3; rotation?: V3; color: string; roughness?: number }) {
  return (
    <mesh position={position} rotation={rotation} castShadow receiveShadow>
      <cylinderGeometry args={[args[0], args[1], args[2], 24]} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

/** A CanvasTexture drawn with a 2D function. Redraws when deps change or web fonts finish loading. */
export function useCanvasTexture(w: number, h: number, draw: Draw, deps: unknown[] = []) {
  const { fontsReady } = useStudio();
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [w, h]);
  useEffect(() => {
    const c = tex.image as HTMLCanvasElement;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, w, h);
    draw(g, w, h);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex, fontsReady, ...deps]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Loads an image for drawing on a canvas. Returns null until loaded, or if it fails (the drawing then falls back). */
export function useImage(src?: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    setImg(null);
    if (!src) return;
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => setImg(i);
    i.src = src;
    return () => { i.onload = null; };
  }, [src]);
  return img;
}

/** Wraps a clickable object: hover shows a label and pointer, click moves the camera to `to`. */
export function Hotspot({ to, label, children, onSelect }: { to: ViewId; label: string; children: ReactNode; onSelect?: () => void }) {
  const { view, go, setHover } = useStudio();
  const [over, setOver] = useState(false);
  const active = view !== to || !!onSelect;
  useCursor(over && active);
  return (
    <group
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setOver(true); if (active) setHover(label); }}
      onPointerOut={() => { setOver(false); setHover(null); }}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta > 6) return; /* a drag, not a click */ if (active) { setHover(null); onSelect?.(); go(to); } }}
    >
      {children}
    </group>
  );
}
