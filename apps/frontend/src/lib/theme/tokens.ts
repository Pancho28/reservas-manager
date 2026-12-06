/**
 * Design Tokens Centralizados - Identidad Visual "Bistró Botánico & Espresso"
 * Sistema de Diseño Material UI v6 para ReservasManager.
 * 
 * Regla Inquebrantable de Clean Code:
 * Este es el ÚNICO archivo del frontend autorizado para contener códigos hexadecimales.
 * Todo componente debe consumir estas constantes a través de `theme.palette`.
 */
export const brandTokens = {
  light: {
    primary: {
      main: '#2D6A4F',       // Verde Salvia Profundo
      light: '#40916C',
      dark: '#1B4332',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#8C2D38',       // Vino Burdeos Suave
      light: '#A8424E',
      dark: '#641E26',
      contrastText: '#FFFFFF',
    },
    background: {
      default: '#FAF7F2',    // Crema Alabastro
      paper: '#FFFFFF',      // Blanco Puro
    },
    text: {
      primary: '#1C1917',    // Carbón Espresso
      secondary: '#6B5E58',  // Topo Cálido
    },
    divider: 'rgba(28, 25, 23, 0.10)',
    success: {
      main: '#10B981',
    },
    warning: {
      main: '#F59E0B',
    },
    error: {
      main: '#DC2626',
    },
    info: {
      main: '#0284C7',
    },
  },
  dark: {
    primary: {
      main: '#52B788',       // Verde Salvia Luminoso
      light: '#74C69D',
      dark: '#2D6A4F',
      contrastText: '#0F1715',
    },
    secondary: {
      main: '#C95B68',       // Burdeos Merlot Suave
      light: '#DE7A86',
      dark: '#8C2D38',
      contrastText: '#FFFFFF',
    },
    background: {
      default: '#161211',    // Espresso Profundo
      paper: '#221C1A',      // Moca Oscuro
    },
    text: {
      primary: '#F5EBE6',    // Crema Suave
      secondary: '#B5A69F',  // Piedra Cálida
    },
    divider: 'rgba(245, 235, 230, 0.12)',
    success: {
      main: '#10B981',
    },
    warning: {
      main: '#F59E0B',
    },
    error: {
      main: '#EF4444',
    },
    info: {
      main: '#38BDF8',
    },
  },
  tableStatus: {
    AVAILABLE: '#10B981',    // Verde esmeralda mesa disponible
    RESERVED: '#3B82F6',     // Azul zafiro mesa reservada
    OCCUPIED: '#F59E0B',     // Ámbar mesa ocupada
    CLEANING: '#A855F7',     // Púrpura mesa en higienización
  },
} as const;

export type BrandTokens = typeof brandTokens;
export type PaletteMode = 'light' | 'dark';
