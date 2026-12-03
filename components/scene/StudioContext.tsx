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
  selectProject: (i: number) => void;
  setHover: (label: string | null) => void;
};

export const StudioContext = createContext<StudioState | null>(null);

export function useStudio() {
  const s = useContext(StudioContext);
  if (!s) throw new Error('useStudio must be used inside <StudioContext.Provider>');
  return s;
}
