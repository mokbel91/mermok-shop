'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Locale } from '@mermok/shared';

type Overlay = 'search' | 'menu' | 'cookies' | null;

interface UiState {
  overlay: Overlay;
  open: (o: Exclude<Overlay, null>) => void;
  close: () => void;
  /** Per-locale route params of the current page (e.g. product slugs) for the language switcher. */
  alternates: Partial<Record<Locale, Record<string, string>>> | null;
  setAlternates: (a: Partial<Record<Locale, Record<string, string>>> | null) => void;
}

const Ctx = createContext<UiState | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [alternates, setAlternates] = useState<UiState['alternates']>(null);
  return (
    <Ctx.Provider
      value={{ overlay, open: setOverlay, close: () => setOverlay(null), alternates, setAlternates }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useUi() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useUi outside UiProvider');
  return ctx;
}
