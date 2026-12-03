'use client';
import { useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useCursor } from '@react-three/drei';
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import * as THREE from 'three';
import { useStudio } from './StudioContext';
import { useCanvasTexture } from './helpers';
import { drawClockFace } from '@/lib/draw';

/*
  Atmosphere layered over the baked room: the visible shaft of sunlight through the blinds,
  dust drifting in it, steam off the mug, glowing bulbs (for bloom), the wall clock, and the
  post-processing pass (bloom, vignette, film grain). All of it follows the time of day.
*/

type V3 = [number, number, number];

// The window opening on the right wall (x = 1.6), as built in blender/build_studio.py.
const WIN = { x: 1.59, y0: 0.97, y1: 2.83, z0: 2.02, z1: 3.48, mullion: 2.75, blindsFrom: 1.35, slat: 0.075 };

const useSunDir = () => {
  const { light } = useStudio();
  return useMemo(() => new THREE.Vector3(...light.sunDir).normalize(), [light.sunDir]);
};

// GLSL shared by the beam and the dust: is a point lit through the window and between the slats?
const windowLight = /* glsl */ `
  uniform vec3 uDir;
  float windowLight(vec3 p, out float dist) {
    dist = (${WIN.x.toFixed(3)} - p.x) / uDir.x;
    vec3 w = p + uDir * dist;
    float inWin = step(${WIN.z0.toFixed(3)}, w.z) * step(w.z, ${WIN.z1.toFixed(3)}) * step(${WIN.y0.toFixed(3)}, w.y) * step(w.y, ${WIN.y1.toFixed(3)});
    inWin *= step(0.022, abs(w.z - ${WIN.mullion.toFixed(3)}));
    float f = fract((w.y - ${WIN.blindsFrom.toFixed(3)}) / ${WIN.slat.toFixed(3)});
    float open = w.y > ${WIN.blindsFrom.toFixed(3)} ? smoothstep(0.32, 0.42, f) * (1.0 - smoothstep(0.82, 0.92, f)) : 1.0;
    return inWin * open;
  }
`;

/* The light shaft: a prism from the window back along the sun direction, shaded with the blind stripes. */
function SunBeam() {
  const { light } = useStudio();
  const dir = useSunDir();
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(1, 1, 1);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const L = 3.4;
    for (let i = 0; i < pos.count; i++) {
      const sx = pos.getX(i), sy = pos.getY(i), sz = pos.getZ(i);
      const y = sy > 0 ? WIN.y1 : WIN.y0, z = sz > 0 ? WIN.z1 : WIN.z0;
      const p = new THREE.Vector3(WIN.x, y, z);
      if (sx < 0) p.addScaledVector(dir, -L);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeBoundingSphere();
    return g;
  }, [dir]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uDir: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uStrength: { value: 1 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${windowLight}
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        float d;
        float lit = windowLight(vWorld, d);
        float fade = exp(-d * 0.9) * smoothstep(0.0, 0.35, d);
        // fade out close to the camera, so the shaft reads as light in the air, not bands on the lens
        float near = smoothstep(0.6, 1.8, distance(vWorld, cameraPosition));
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + vWorld.y * 4.0 + vWorld.z * 2.0);
        float a = lit * fade * near * shimmer * uStrength * 0.03;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  }), []);
  useFrame(({ clock }) => {
    mat.uniforms.uDir.value.copy(dir);
    mat.uniforms.uColor.value.setRGB(...light.sun);
    mat.uniforms.uStrength.value = light.beam;
    mat.uniforms.uTime.value = clock.elapsedTime;
  });
  return <mesh geometry={geo} material={mat} renderOrder={5} raycast={() => null} />;
}

/* Dust motes that drift through the beam and only sparkle where the light catches them. */
function Dust({ count }: { count: number }) {
  const { light } = useStudio();
  const dir = useSunDir();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(count * 4);
    let s = 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      seed[i * 4] = WIN.y0 + r() * (WIN.y1 - WIN.y0);      // where it crosses the window (y)
      seed[i * 4 + 1] = WIN.z0 + r() * (WIN.z1 - WIN.z0);  // (z)
      seed[i * 4 + 2] = 0.25 + r() * 3.2;                  // how far into the room
      seed[i * 4 + 3] = r() * 100;                         // phase
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 1.5), 6);
    return g;
  }, [count]);
  const { gl } = useThree();
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uDir: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uStrength: { value: 1 },
      uTime: { value: 0 }, uPixel: { value: gl.getPixelRatio() },
    },
    vertexShader: /* glsl */ `
      ${windowLight}
      attribute vec4 seed;
      uniform float uTime;
      uniform float uPixel;
      varying float vLit;
      void main() {
        float ph = seed.w;
        vec3 p = vec3(${WIN.x.toFixed(3)}, seed.x, seed.y) - uDir * seed.z;
        p += vec3(sin(uTime * 0.13 + ph) * 0.06, sin(uTime * 0.09 + ph * 1.7) * 0.05 - mod(uTime * 0.008 + ph, 0.25), cos(uTime * 0.11 + ph * 0.7) * 0.06);
        float d;
        vLit = windowLight(p, d) * exp(-d * 0.35) * (0.6 + 0.4 * sin(uTime * 1.3 + ph * 3.0));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = (1.2 + fract(ph) * 1.6) * uPixel * (2.2 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      varying float vLit;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, r) * vLit * uStrength;
        gl_FragColor = vec4(uColor * a * 1.6, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }), [gl]);
  useFrame(({ clock }) => {
    mat.uniforms.uDir.value.copy(dir);
    mat.uniforms.uColor.value.setRGB(...light.sun);
    mat.uniforms.uStrength.value = light.beam;
    mat.uniforms.uTime.value = clock.elapsedTime;
  });
  return <points geometry={geo} material={mat} renderOrder={6} raycast={() => null} />;
}

/* Wisps of steam rising off the coffee. */
function Steam() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float x = vUv.x - 0.5 + sin(vUv.y * 6.0 - uTime * 1.4) * 0.12 * vUv.y;
        float wisp = smoothstep(0.22, 0.0, abs(x)) * (0.5 + 0.5 * sin(vUv.y * 14.0 - uTime * 3.0 + sin(uTime + vUv.x * 5.0)));
        float fade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        gl_FragColor = vec4(vec3(1.0), wisp * fade * 0.16);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }), []);
  useFrame(({ clock }) => { mat.uniforms.uTime.value = clock.elapsedTime; });
  return (
    <group position={[1.16, 0.985, 0.6]}>
      {[0, Math.PI / 2].map((r) => (
        <mesh key={r} rotation={[0, r, 0]} material={mat} raycast={() => null}>
          <planeGeometry args={[0.07, 0.22]} />
        </mesh>
      ))}
    </group>
  );
}

/* The sky outside the window, following the time of day (stars at night). */
function Sky() {
  const { light } = useStudio();
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uStars: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uLow; uniform float uStars; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec3 c = mix(uLow, uTop, smoothstep(0.15, 0.95, vUv.y));
        vec2 g = floor(vUv * vec2(160.0, 140.0));
        float star = step(0.992, hash(g)) * smoothstep(0.35, 0.8, vUv.y) * uStars;
        gl_FragColor = vec4(c + star * 0.9, 1.0);
      }`,
    toneMapped: false,
  }), []);
  useFrame(() => {
    mat.uniforms.uTop.value.setRGB(...light.skyTop);
    mat.uniforms.uLow.value.setRGB(...light.skyLow);
    mat.uniforms.uStars.value = light.stars;
  });
  return (
    <mesh position={[2.6, 1.9, 2.75]} rotation={[0, -Math.PI / 2, 0]} material={mat} raycast={() => null}>
      <planeGeometry args={[4.5, 3.4]} />
    </mesh>
  );
}

/* Bright cores for the lamp bulb and the monitor light bar, so bloom has something to catch. */
function Glows() {
  const { light } = useStudio();
  const lampPos = useMemo(() => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(0.9, 1.25, 0.32), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, -0.55)), new THREE.Vector3(1, 1, 1));
    return new THREE.Vector3(0, -0.075, 0).applyMatrix4(m).toArray() as V3;
  }, []);
  const lamp = useMemo(() => new THREE.Color('#ffd59a').multiplyScalar(0.25 + 5 * light.lamp), [light.lamp]);
  const pendant = useMemo(() => new THREE.Color('#ffd59a').multiplyScalar(0.3 + 5 * light.pendant), [light.pendant]);
  const floor = useMemo(() => new THREE.Color('#ffd59a').multiplyScalar(0.3 + 5 * light.floorLamp), [light.floorLamp]);
  return (
    <>
      <mesh position={[-2.2, 2.43, 3.0]} raycast={() => null}>
        <sphereGeometry args={[0.045, 16, 12]} />
        <meshBasicMaterial color={pendant} toneMapped={false} />
      </mesh>
      <mesh position={[-3.98, 1.81, 1.76]} raycast={() => null}>
        <sphereGeometry args={[0.035, 16, 12]} />
        <meshBasicMaterial color={floor} toneMapped={false} />
      </mesh>
      <mesh position={lampPos} raycast={() => null}>
        <sphereGeometry args={[0.02, 16, 12]} />
        <meshBasicMaterial color={lamp} toneMapped={false} />
      </mesh>
      <mesh position={[-0.25, 1.4135, 0.221]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <planeGeometry args={[0.44, 0.008]} />
        <meshBasicMaterial color={new THREE.Color('#ffe2b8').multiplyScalar(2.2)} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

/* Wall clock showing the lighting's hour. Click it to play the whole day as a time-lapse. */
function WallClock() {
  const { light, playDay, setHover } = useStudio();
  const face = useCanvasTexture(512, 512, drawClockFace);
  const [over, setOver] = useState(false);
  useCursor(over);
  const h = light.hour;
  const tint = useMemo(() => new THREE.Color(...light.paper).multiplyScalar(0.92), [light.paper]);
  const hourA = -((h % 12) / 12) * Math.PI * 2;
  const minA = -((h % 1) * Math.PI * 2);
  return (
    <group
      position={[-1.86, 2.16, 0.012]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setOver(true); setHover('Play the day'); }}
      onPointerOut={() => { setOver(false); setHover(null); }}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta > 6) return; setHover(null); playDay(); }}
    >
      <mesh position={[0.008, -0.012, 0]}>
        <circleGeometry args={[0.142, 48]} />
        <meshBasicMaterial color="#000" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0, 0.008]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.138, 0.138, 0.016, 48]} />
        <meshBasicMaterial color={new THREE.Color('#1b1a19').multiply(tint)} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.0165]}>
        <circleGeometry args={[0.125, 48]} />
        <meshBasicMaterial map={face} color={tint} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.019]} rotation={[0, 0, hourA]}>
        <planeGeometry args={[0.009, 0.075]} />
        <meshBasicMaterial color="#1b1a19" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.02]} rotation={[0, 0, minA]}>
        <planeGeometry args={[0.006, 0.105]} />
        <meshBasicMaterial color="#1b1a19" toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, 0.021]}>
        <circleGeometry args={[0.007, 16]} />
        <meshBasicMaterial color="#ffd84a" toneMapped={false} />
      </mesh>
    </group>
  );
}

/* Bloom on the glowing things, plus a vignette and fine film grain. Skipped on phones to keep them smooth. */
function Effects() {
  const { size } = useThree();
  if (size.width < 700) return null;
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.9} radius={0.75} />
      <Vignette offset={0.28} darkness={0.55} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.12} />
    </EffectComposer>
  );
}

export function Ambience() {
  const { size } = useThree();
  const phone = size.width < 700;
  const calm = useRef(typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  return (
    <>
      <Sky />
      <SunBeam />
      {!calm.current && <Dust count={phone ? 260 : 700} />}
      {!calm.current && <Steam />}
      <Glows />
      <WallClock />
      <Effects />
    </>
  );
}
