'use client';

import React from 'react';
import Link from 'next/link';
import { Box, Button, Stack, Typography } from '@mui/material';
import RestaurantIcon from '@mui/icons-material/Restaurant';

const FOOTER_LINKS = [
  { label: 'Explorar Restaurantes', href: '/' },
  { label: 'Buscar mi reserva', href: '/reservas/buscar' },
  { label: 'Mis Reservas', href: '/mis-reservas' },
  { label: 'Iniciar Sesión', href: '/login' },
  { label: 'Crear Cuenta', href: '/registro' },
];

export function PublicFooter() {
  return (
    <Box
      component="footer"
      sx={{
        mt: 8,
        pt: 4,
        pb: 2,
        borderTop: 1,
        borderColor: 'divider',
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'flex-start', md: 'center' },
        gap: 3,
      }}
    >
      <Box>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
          <RestaurantIcon sx={{ color: 'primary.main', fontSize: 20 }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            ReservasManager
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          Reserva tu mesa en los mejores restaurantes en segundos.
        </Typography>
        <Typography variant="caption" color="text.secondary">
          © 2026 ReservasManager. Todos los derechos reservados.
        </Typography>
      </Box>

      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {FOOTER_LINKS.map((item) => (
          <Button
            key={item.href}
            component={Link}
            href={item.href}
            size="small"
            color="inherit"
            sx={{ color: 'text.secondary', fontWeight: 600 }}
          >
            {item.label}
          </Button>
        ))}
      </Stack>
    </Box>
  );
}
