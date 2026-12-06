'use client';

import React from 'react';
import Link from 'next/link';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import RestaurantIcon from '@mui/icons-material/Restaurant';
import LoginIcon from '@mui/icons-material/Login';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAuth } from '@/context/AuthContext';
import { getRoleLabel } from '@/lib/role-utils';
import { ThemeToggle } from '@/components/common/ThemeToggle';

export type PublicRouteKey = 'home' | 'my-reservations' | 'restaurant' | 'find-reservation';

interface PublicNavbarProps {
  activeRoute?: PublicRouteKey;
}

function AuthenticatedActions({
  activeRoute,
  canAccessAdmin,
  isFloorStaff,
  fullName,
  roleLabel,
  onLogout,
}: {
  activeRoute: PublicRouteKey;
  canAccessAdmin: boolean;
  isFloorStaff: boolean;
  fullName: string;
  roleLabel: string;
  onLogout: () => Promise<void>;
}) {
  return (
    <Stack direction="row" spacing={2} alignItems="center">
      <Box sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' } }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          {fullName}
        </Typography>
        <Chip
          label={roleLabel}
          size="small"
          color="primary"
          variant="outlined"
          sx={{ fontSize: '0.7rem', height: 20 }}
        />
      </Box>
      {canAccessAdmin && (
        <Button component={Link} href="/admin/usuarios" variant="contained" color="primary" size="small" sx={{ fontWeight: 600 }}>
          Panel Administrativo
        </Button>
      )}
      {!canAccessAdmin && isFloorStaff && (
        <Button component={Link} href="/hostess/sala" variant="contained" color="primary" size="small" sx={{ fontWeight: 600 }}>
          Panel de Sala
        </Button>
      )}
      {!canAccessAdmin && !isFloorStaff && (
        <Button
          component={Link}
          href={activeRoute === 'my-reservations' ? '/' : '/mis-reservas'}
          variant="outlined"
          color="primary"
          size="small"
          sx={{ fontWeight: 600 }}
        >
          {activeRoute === 'my-reservations' ? 'Explorar Restaurantes' : 'Mis Reservas'}
        </Button>
      )}
      <Button
        variant="outlined"
        color="inherit"
        size="small"
        onClick={onLogout}
        startIcon={<LogoutIcon />}
        sx={{ borderColor: 'divider' }}
      >
        Salir
      </Button>
    </Stack>
  );
}

export function PublicNavbar({ activeRoute = 'home' }: PublicNavbarProps) {
  const { user, isAuthenticated, isLoading, logout, isSuperadmin, isRestaurantAdmin, isFloorStaff } =
    useAuth();

  const canAccessAdmin = isSuperadmin || isRestaurantAdmin;
  const activeStaffRole =
    user?.staffAssignments?.find((a) => a.isActive)?.staffRole ||
    user?.staffAssignments?.[0]?.staffRole;
  const roleLabel = user ? getRoleLabel(user.systemRole, activeStaffRole) : '';

  return (
    <Box
      component="header"
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 2,
        p: 2,
        mb: 5,
        borderRadius: 3,
        bgcolor: 'background.paper',
        backdropFilter: 'blur(12px)',
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Box
        component={Link}
        href="/"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          textDecoration: 'none',
          color: 'text.primary',
        }}
      >
        <RestaurantIcon sx={{ color: 'primary.main', fontSize: 28 }} />
        <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
          ReservasManager
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <ThemeToggle size="small" />
        {isLoading ? (
          <CircularProgress size={24} color="primary" />
        ) : isAuthenticated && user ? (
          <AuthenticatedActions
            activeRoute={activeRoute}
            canAccessAdmin={canAccessAdmin}
            isFloorStaff={isFloorStaff}
            fullName={user.fullName}
            roleLabel={roleLabel}
            onLogout={logout}
          />
        ) : (
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Button
              variant="text"
              color="inherit"
              component={Link}
              href="/reservas/buscar"
              sx={{ fontWeight: 500 }}
            >
              Buscar mi reserva
            </Button>
            <Button
              variant="outlined"
              color="inherit"
              component={Link}
              href="/registro"
              sx={{ borderColor: 'divider', fontWeight: 500 }}
            >
              Crear Cuenta
            </Button>
            <Button
              variant="contained"
              color="primary"
              component={Link}
              href="/login"
              startIcon={<LoginIcon />}
              sx={{ fontWeight: 600 }}
            >
              Iniciar Sesión
            </Button>
          </Stack>
        )}
      </Box>
    </Box>
  );
}
