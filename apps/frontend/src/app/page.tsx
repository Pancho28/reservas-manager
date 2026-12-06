'use client';

import React from 'react';
import { Box, Typography } from '@mui/material';
import { PublicPageShell } from '@/components/layout/PublicPageShell';
import { MarketplaceCatalog } from '@/components/marketplace/MarketplaceCatalog';

export default function HomePage() {
  return (
    <PublicPageShell activeRoute="home">
      <Box sx={{ textAlign: 'center', mb: 7, py: 3 }}>
        <Typography variant="h1" sx={{ mb: 2 }}>
          Descubre y reserva tu mesa en los mejores restaurantes
        </Typography>
        <Typography
          variant="body1"
          sx={{ color: 'text.secondary', maxWidth: 640, mx: 'auto', fontSize: '1.125rem' }}
        >
          Explora por ciudad, consulta disponibilidad al instante y confirma tu reserva en segundos.
        </Typography>
      </Box>

      <MarketplaceCatalog />
    </PublicPageShell>
  );
}
