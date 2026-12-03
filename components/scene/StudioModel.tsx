'use client';
import { useGLTF, useTexture } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { PRESETS, type Preset } from '@/lib/lighting';
import { useStudio } from './StudioContext';

export const MODEL_URL = '/models/studio.glb';
const lightUrl = (p: Preset, mesh: string) => `/models/light/${p}_${mesh}.jpg`;
const sway = { value: 0 };

/*
  The room built and light-baked in Blender (blender/build_studio.py).

    baked_room    walls, floor, window, blinds, rug      lighting baked into textures
    baked_desk    furniture and everything on the desk    lighting baked into textures
    live_plants   ivy and grass, vertex coloured           lit live by the scene lights

  Each baked mesh has four lighting textures (morning, afternoon, evening, night) in
  public/models/light/. A small shader cross-fades between the two that match the time of day.
  It is unlit: the textures already hold the light and shadows, so phones have no lighting work to do.
*/
const blendShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D mapA;
    uniform sampler2D mapB;
    uniform float mixT;
    varying vec2 vUv;
    void main() {
      gl_FragColor = mix(texture2D(mapA, vUv), texture2D(mapB, vUv), mixT);
      #include <colorspace_fragment>
    }`,
};

function useLightMaps(mesh: string) {
  const urls = PRESETS.map((p) => lightUrl(p, mesh));
  const textures = useTexture(urls);
  return useMemo(() => {
    const out = {} as Record<Preset, THREE.Texture>;
    PRESETS.forEach((p, i) => {
      const t = textures[i];
      t.flipY = false; // glTF UV convention
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      out[p] = t;
    });
    return out;
  }, [textures]);
}

export function StudioModel({ url = MODEL_URL }: { url?: string }) {
  const { scene } = useGLTF(url);
  const { light } = useStudio();
  const maps = { baked_room: useLightMaps('baked_room'), baked_desk: useLightMaps('baked_desk') };

  const materials = useMemo(() => {
    const out: THREE.ShaderMaterial[] = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const old = mesh.material as THREE.MeshStandardMaterial;
      if (mesh.name === 'baked_room' || mesh.name === 'baked_desk') {
        const m = new THREE.ShaderMaterial({
          ...blendShader,
          uniforms: { mapA: { value: null }, mapB: { value: null }, mixT: { value: 0 } },
          toneMapped: false,
        });
        m.userData.mesh = mesh.name;
        mesh.material = m;
        // spatial index so rays (used to check what's in front of the monitor) stay fast
        mesh.geometry.boundsTree = new MeshBVH(mesh.geometry);
        mesh.raycast = acceleratedRaycast;
        out.push(m);
        old.map?.dispose();
        old.dispose();
      } else if (mesh.name.startsWith('live')) {
        // Plants sway gently: a small wind wobble added in the vertex shader.
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 });
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = sway;
          shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             float w = sin(uTime * 1.1 + position.y * 5.0 + position.x * 3.0) * 0.5 + sin(uTime * 2.3 + position.z * 7.0) * 0.25;
             transformed.x += w * 0.004;
             transformed.z += cos(uTime * 0.9 + position.y * 4.0) * 0.003;`,
          );
        };
        mesh.material = m;
        old.dispose();
      }
    });
    return out;
  }, [scene]);

  useFrame(({ clock }) => {
    sway.value = clock.elapsedTime;
    for (const m of materials) {
      const set = maps[m.userData.mesh as 'baked_room' | 'baked_desk'];
      m.uniforms.mapA.value = set[light.a];
      m.uniforms.mapB.value = set[light.b];
      m.uniforms.mixT.value = light.t;
    }
  });

  return <primitive object={scene} />;
}

useGLTF.preload(MODEL_URL);
useTexture.preload(PRESETS.flatMap((p) => [lightUrl(p, 'baked_room'), lightUrl(p, 'baked_desk')]));
