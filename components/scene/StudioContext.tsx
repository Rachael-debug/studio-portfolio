'use client';
import { createContext, useContext } from 'react';
import type { ViewId } from '@/lib/content';
import type { Lighting } from '@/lib/lighting';

export type StudioState = {
  view: ViewId;
  project: number;
  fontsReady: boolean;
  /** Time-of-day lighting: which baked moods to blend, plus settings for the live-lit parts. */
  light: Lighting;
  go: (v: ViewId) => void;
  /** Opening sequence: 'loading' (hold on the monitor), 'intro' (lights up, camera glides out), 'ready'. */
  phase: 'loading' | 'intro' | 'ready';
  /** performance.now() / 1000 when the intro started. */
  introStart: number;
  /** Bumped by the reset button: glide the Studio view back to its starting direction. */
  resetTick: number;
  /** Called when the visitor starts dragging to look around (shows the reset button). */
  onTurn: () => void;
  /** Play the whole day as a time-lapse. */
  playDay: () => void;
  selectProject: (i: number) => void;
  setHover: (label: string | null) => void;
};

export const StudioContext = createContext<StudioState | null>(null);

export function useStudio() {
  const s = useContext(StudioContext);
  if (!s) throw new Error('useStudio must be used inside <StudioContext.Provider>');
  return s;
}
