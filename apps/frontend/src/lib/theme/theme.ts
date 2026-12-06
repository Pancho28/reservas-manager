'use client';

import { createTheme, Theme } from '@mui/material/styles';
import { brandTokens, PaletteMode } from './tokens';

/**
 * Generador de Tema Material UI v6 - Identidad "Bistró Botánico & Espresso"
 */
export function buildTheme(mode: PaletteMode = 'dark'): Theme {
  const tokens = brandTokens[mode];

  return createTheme({
    palette: {
      mode,
      primary: tokens.primary,
      secondary: tokens.secondary,
      background: tokens.background,
      text: tokens.text,
      divider: tokens.divider,
      success: tokens.success,
      warning: tokens.warning,
      error: tokens.error,
      info: tokens.info,
    },
    typography: {
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      h1: {
        fontFamily: '"Outfit", "Inter", sans-serif',
        fontSize: '2.5rem',
        fontWeight: 700,
        letterSpacing: '-0.025em',
        lineHeight: 1.2,
      },
      h2: {
        fontFamily: '"Outfit", "Inter", sans-serif',
        fontSize: '2rem',
        fontWeight: 700,
        letterSpacing: '-0.02em',
        lineHeight: 1.25,
      },
      h3: {
        fontFamily: '"Outfit", "Inter", sans-serif',
        fontSize: '1.5rem',
        fontWeight: 600,
        letterSpacing: '-0.015em',
        lineHeight: 1.3,
      },
      h4: {
        fontFamily: '"Outfit", "Inter", sans-serif',
        fontSize: '1.25rem',
        fontWeight: 600,
        letterSpacing: '-0.01em',
      },
      h5: {
        fontFamily: '"Outfit", "Inter", sans-serif',
        fontSize: '1.125rem',
        fontWeight: 600,
      },
      h6: {
        fontFamily: '"Outfit", "Inter", sans-serif',
        fontSize: '1rem',
        fontWeight: 600,
      },
      button: {
        textTransform: 'none',
        fontWeight: 600,
        letterSpacing: '0.01em',
      },
    },
    shape: {
      borderRadius: 12,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: tokens.background.default,
            color: tokens.text.primary,
            transition: 'background-color 0.3s ease, color 0.3s ease',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 12,
            padding: '10px 22px',
            transition: 'all 0.2s ease-in-out',
          },
          containedPrimary: {
            '&:hover': {
              backgroundColor: tokens.primary.dark,
            },
          },
          outlined: {
            borderColor: tokens.divider,
            '&:hover': {
              borderColor: tokens.primary.main,
              backgroundColor: mode === 'dark' ? 'rgba(82, 183, 136, 0.08)' : 'rgba(45, 106, 79, 0.05)',
            },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: tokens.background.paper,
            border: `1px solid ${tokens.divider}`,
            borderRadius: 12,
            boxShadow:
              mode === 'dark'
                ? '0 4px 20px rgba(0, 0, 0, 0.3)'
                : '0 4px 20px rgba(28, 25, 23, 0.05)',
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            backgroundColor: tokens.background.paper,
            borderRadius: 12,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: 16,
            border: `1px solid ${tokens.divider}`,
            backgroundColor: tokens.background.paper,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            '& fieldset': {
              borderColor: tokens.divider,
              transition: 'border-color 0.2s ease',
            },
            '&:hover fieldset': {
              borderColor: tokens.text.secondary,
            },
            '&.Mui-focused fieldset': {
              borderColor: tokens.primary.main,
            },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            fontWeight: 600,
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottom: `1px solid ${tokens.divider}`,
          },
          head: {
            fontWeight: 700,
            color: tokens.text.secondary,
          },
        },
      },
    },
  });
}

// Exportación del tema por defecto (Modo oscuro activo para máxima inmersión en panel y marketplace)
export const theme = buildTheme('dark');
