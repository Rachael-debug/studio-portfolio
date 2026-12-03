'use client';
import { Component, Suspense, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { StudioContext, type StudioState } from './StudioContext';
import { Board, Calendar, Desk, DeskItems, Laptop, Lights, Monitor, Poster, Room, Shelves, SUN } from './Room';
import { Plants } from './Plants';
import { Blinds, Chair, DeskExtras, DeskLamp, Rug, StringLights } from './Atmosphere';
import { CameraRig } from './CameraRig';
import { StudioModel } from './StudioModel';
import { Overlays } from './Overlays';
import { Ambience } from './Ambience';

/**
 * true  = the Blender model in public/models/studio.glb (baked light, the polished look)
 * false = the room built from simple shapes in code (no 3D file needed)
 * If the model fails to load, the code-built room is used automatically.
 */
const USE_BAKED_MODEL = true;

/* The room built from code: boxes, cylinders and live lights and shadows. */
function ProceduralStudio() {
  return (
    <>
      <Lights />
      <Room />
      <Desk />
      <Monitor />
      <Laptop />
      <DeskItems />
      <Poster />
      <Shelves />
      <Plants />
      <Calendar />
      <Board />
      <Blinds />
      <StringLights />
      <DeskLamp />
      <DeskExtras />
      <Rug />
      <Chair />
    </>
  );
}

/* The Blender room. Only the plants use live light; everything else is baked. */
function BakedStudio({ light }: { light: StudioState['light'] }) {
  return (
    <>
      <color attach="background" args={light.bg} />
      <hemisphereLight args={[new THREE.Color(...light.sky), '#3d2c22', light.skyI]} />
      <directionalLight color={new THREE.Color(...light.sun)} intensity={light.sunI} position={SUN} />
      <StudioModel />
      <Overlays />
      <Ambience />
    </>
  );
}

class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn('Studio model failed to load, using the code-built room.', e); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function Studio(props: StudioState) {
  return (
    <Canvas
      shadows={USE_BAKED_MODEL ? false : { type: THREE.PCFShadowMap }}
      dpr={[1, 2]}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}
      camera={{ fov: 42, near: 0.05, far: 40, position: [0.95, 1.8, 3.9] }}
      onPointerMissed={() => props.setHover(null)}
    >
      {/* Context does not cross the Canvas boundary on its own, so provide it again inside. */}
      <StudioContext.Provider value={props}>
        <color attach="background" args={['#241f1b']} />
        {USE_BAKED_MODEL ? (
          <ModelBoundary fallback={<ProceduralStudio />}>
            <Suspense fallback={null}>
              <BakedStudio light={props.light} />
            </Suspense>
          </ModelBoundary>
        ) : (
          <ProceduralStudio />
        )}
        <CameraRig />
      </StudioContext.Provider>
    </Canvas>
  );
}
