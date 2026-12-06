import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { ColorModeProvider, useColorMode } from './ColorModeContext';

describe('ColorModeContext', () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = 'reservas_color_mode=; Max-Age=0; path=/';
  });

  it('debe inicializar en modo dark por defecto si no se provee initialMode', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ColorModeProvider>{children}</ColorModeProvider>
    );

    const { result } = renderHook(() => useColorMode(), { wrapper });
    expect(result.current.mode).toBe('dark');
  });

  it('debe inicializar inmediatamente con initialMode="light" provisto desde SSR sin parpadeo', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ColorModeProvider initialMode="light">{children}</ColorModeProvider>
    );

    const { result } = renderHook(() => useColorMode(), { wrapper });
    expect(result.current.mode).toBe('light');
  });

  it('debe alternar entre dark y light al llamar toggleColorMode y persistir en cookie y localStorage', () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ColorModeProvider initialMode="dark">{children}</ColorModeProvider>
    );

    const { result } = renderHook(() => useColorMode(), { wrapper });

    act(() => {
      result.current.toggleColorMode();
    });

    expect(result.current.mode).toBe('light');
    expect(localStorage.getItem('reservas_color_mode')).toBe('light');
    expect(document.cookie).toContain('reservas_color_mode=light');

    act(() => {
      result.current.toggleColorMode();
    });

    expect(result.current.mode).toBe('dark');
    expect(localStorage.getItem('reservas_color_mode')).toBe('dark');
    expect(document.cookie).toContain('reservas_color_mode=dark');
  });

  it('NUNCA debe sobrescribir con dark el tema light guardado en cookie o localStorage al re-montar tras cerrar sesión', () => {
    localStorage.setItem('reservas_color_mode', 'light');
    document.cookie = 'reservas_color_mode=light; path=/';

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ColorModeProvider initialMode="dark">{children}</ColorModeProvider>
    );

    const { result } = renderHook(() => useColorMode(), { wrapper });

    expect(result.current.mode).toBe('light');
    expect(localStorage.getItem('reservas_color_mode')).toBe('light');
    expect(document.cookie).toContain('reservas_color_mode=light');
  });
});
