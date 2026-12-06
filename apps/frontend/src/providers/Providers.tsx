'use client';

import React, { useState, useMemo } from 'react';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v14-appRouter';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { buildTheme } from '@/lib/theme/theme';
import { PaletteMode } from '@/lib/theme/tokens';
import { ColorModeProvider, useColorMode } from '@/context/ColorModeContext';
import { AuthProvider } from '@/context/AuthContext';

function DynamicThemeProvider({ children }: { children: React.ReactNode }) {
  const { mode } = useColorMode();
  const currentTheme = useMemo(() => buildTheme(mode), [mode]);

  return (
    <ThemeProvider theme={currentTheme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}

interface ProvidersProps {
  children: React.ReactNode;
  initialMode?: PaletteMode;
}

export function Providers({ children, initialMode = 'dark' }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ColorModeProvider initialMode={initialMode}>
        <DynamicThemeProvider>
          <QueryClientProvider client={queryClient}>
            <SnackbarProvider
              maxSnack={3}
              autoHideDuration={4000}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            >
              <AuthProvider>{children}</AuthProvider>
            </SnackbarProvider>
          </QueryClientProvider>
        </DynamicThemeProvider>
      </ColorModeProvider>
    </AppRouterCacheProvider>
  );
}
