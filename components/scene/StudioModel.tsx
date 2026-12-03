'use client';
import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';

export const MODEL_URL = '/models/studio.glb';

/*
  The room built and light-baked in Blender (blender/build_studio.py).

  The model has three meshes:
    baked_room    walls, floor, window, blinds, rug          lighting baked into the texture
    baked_desk    furniture and everything on the desk        lighting baked into the texture
    live_plants   ivy and grass, vertex coloured               lit live, so it gets the scene lights
  Baked meshes are shown unlit (MeshBasicMaterial): the texture already holds the light and shadows,
  so the browser doesn't have to compute any, which keeps it fast on phones.
*/
export function StudioModel({ url = MODEL_URL }: { url?: string }) {
  const { scene } = useGLTF(url);

  useMemo(() => {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const old = mesh.material as THREE.MeshStandardMaterial;
      if (mesh.name.startsWith('baked')) {
        if (old.map) {
          old.map.anisotropy = 8;
          old.map.colorSpace = THREE.SRGBColorSpace;
        }
        mesh.material = new THREE.MeshBasicMaterial({ map: old.map, toneMapped: false });
      } else if (mesh.name.startsWith('live')) {
        mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 });
      }
      old.dispose();
    });
  }, [scene]);

  return <primitive object={scene} />;
}

useGLTF.preload(MODEL_URL);
