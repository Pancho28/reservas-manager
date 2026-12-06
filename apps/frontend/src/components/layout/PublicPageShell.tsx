'use client';

import React from 'react';
import { Box, Container } from '@mui/material';
import { PublicFooter } from './PublicFooter';
import { PublicNavbar, PublicRouteKey } from './PublicNavbar';

interface PublicPageShellProps {
  children: React.ReactNode;
  activeRoute?: PublicRouteKey;
}

export function PublicPageShell({ children, activeRoute = 'home' }: PublicPageShellProps) {
  return (
    <Box
      sx={(theme) => ({
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: `radial-gradient(circle at top right, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 60%)`,
        py: 5,
      })}
    >
      <Container maxWidth="lg" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <PublicNavbar activeRoute={activeRoute} />
        <Box component="main" sx={{ flexGrow: 1 }}>
          {children}
        </Box>
        <PublicFooter />
      </Container>
    </Box>
  );
}
