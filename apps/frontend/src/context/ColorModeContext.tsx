'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { PaletteMode } from '@/lib/theme/tokens';

export const COLOR_MODE_STORAGE_KEY = 'reservas_color_mode';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

interface ColorModeContextType {
  mode: PaletteMode;
  toggleColorMode: () => void;
}

const ColorModeContext = createContext<ColorModeContextType>({
  mode: 'dark',
  toggleColorMode: () => {},
});

function readStoredColorMode(): PaletteMode | null {
  if (typeof window === 'undefined') return null;

  const cookieMatch = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${COLOR_MODE_STORAGE_KEY}=`));
  const cookieValue = cookieMatch?.split('=')[1];
  if (cookieValue === 'light' || cookieValue === 'dark') {
    return cookieValue;
  }

  const savedLocal = localStorage.getItem(COLOR_MODE_STORAGE_KEY);
  if (savedLocal === 'light' || savedLocal === 'dark') {
    return savedLocal;
  }

  return null;
}

function persistColorMode(nextMode: PaletteMode): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(COLOR_MODE_STORAGE_KEY, nextMode);
  document.cookie = `${COLOR_MODE_STORAGE_KEY}=${nextMode}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
  document.documentElement.style.colorScheme = nextMode;
}

interface ColorModeProviderProps {
  children: ReactNode;
  initialMode?: PaletteMode;
}

export function ColorModeProvider({ children, initialMode = 'dark' }: ColorModeProviderProps) {
  const [mode, setMode] = useState<PaletteMode>(initialMode);

  useEffect(() => {
    const storedMode = readStoredColorMode();
    if (storedMode) {
      setMode(storedMode);
      persistColorMode(storedMode);
      return;
    }
    persistColorMode(initialMode);
  }, [initialMode]);

  const toggleColorMode = useCallback(() => {
    setMode((prev) => {
      const next: PaletteMode = prev === 'dark' ? 'light' : 'dark';
      persistColorMode(next);
      return next;
    });
  }, []);

  const contextValue = useMemo(() => ({ mode, toggleColorMode }), [mode, toggleColorMode]);

  return (
    <ColorModeContext.Provider value={contextValue}>
      {children}
    </ColorModeContext.Provider>
  );
}

export function useColorMode(): ColorModeContextType {
  return useContext(ColorModeContext);
}
