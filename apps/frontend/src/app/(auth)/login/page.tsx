'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  CircularProgress,
  InputAdornment,
  IconButton,
  Container,
  Stack,
} from '@mui/material';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import { useSnackbar } from 'notistack';
import { loginSchema, LoginInput } from '@reservas/shared';
import { useAuth } from '@/context/AuthContext';
import { getDefaultRouteForUser } from '@/lib/role-utils';
import { ThemeToggle } from '@/components/common/ThemeToggle';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitReturnUrl = searchParams.get('returnUrl');

  const { login } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginInput) => {
    const result = await login(data.email, data.password);

    if (result.success) {
      enqueueSnackbar('Inicio de sesión exitoso', { variant: 'success' });
      const activeStaffRole =
        result.user?.staffAssignments?.find((a) => a.isActive)?.staffRole ||
        result.user?.staffAssignments?.[0]?.staffRole;
      const targetUrl =
        explicitReturnUrl || getDefaultRouteForUser(result.user?.systemRole, activeStaffRole);
      router.push(targetUrl);
    } else {
      console.error('[Login] Error de autenticación:', result.error);
      const rawError = result.error || 'Credenciales incorrectas';
      const cleanError = rawError.replace(/\s*\[E-\d+\]/gi, '').trim() || 'Credenciales incorrectas';
      enqueueSnackbar(cleanError, { variant: 'error' });
    }
  };

  return (
    <Card
      sx={{
        backdropFilter: 'blur(16px)',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        boxShadow: 6,
        p: { xs: 2, sm: 4 },
      }}
    >
      <CardContent>
        {/* Header / Logo */}
        <Box sx={{ textAlign: 'center', mb: 4 }}>
          <Box
            component={Link}
            href="/"
            sx={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              textDecoration: 'none',
              color: 'inherit',
              cursor: 'pointer',
              transition: 'transform 0.2s ease, opacity 0.2s ease',
              '&:hover': {
                transform: 'translateY(-2px)',
                opacity: 0.9,
              },
            }}
          >
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 56,
                height: 56,
                borderRadius: 3,
                bgcolor: 'action.hover',
                color: 'primary.main',
                mb: 2,
                border: 1,
                borderColor: 'primary.main',
              }}
            >
              <RestaurantMenuIcon sx={{ fontSize: 32 }} />
            </Box>
            <Typography variant="h1" sx={{ fontSize: '1.85rem', fontWeight: 700, mb: 1 }}>
              ReservasManager
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Acceso unificado al Marketplace, Panel de Hostess y Administración
          </Typography>
        </Box>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack spacing={3}>
            <Box>
              <Typography variant="body2" sx={{ mb: 1, fontWeight: 500, color: 'text.primary' }}>
                Correo Electrónico
              </Typography>
              <TextField
                fullWidth
                id="email"
                type="email"
                placeholder="ejemplo@correo.com"
                autoComplete="email"
                inputProps={{ inputMode: 'email' }}
                {...register('email')}
                error={!!errors.email}
                helperText={errors.email?.message}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailOutlinedIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>

            <Box>
              <Typography variant="body2" sx={{ mb: 1, fontWeight: 500, color: 'text.primary' }}>
                Contraseña
              </Typography>
              <TextField
                fullWidth
                id="password"
                placeholder="••••••••••••"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                {...register('password')}
                error={!!errors.password}
                helperText={errors.password?.message}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlinedIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                        sx={{ color: 'text.secondary' }}
                        aria-label="mostrar u ocultar contraseña"
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Box>

            <Button
              type="submit"
              variant="contained"
              color="primary"
              size="large"
              disabled={isSubmitting}
              sx={{
                py: 1.5,
                fontSize: '1rem',
                fontWeight: 600,
              }}
            >
              {isSubmitting ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                'Iniciar Sesión'
              )}
            </Button>

            <Box sx={{ textAlign: 'center', pt: 1 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                ¿Aún no tienes una cuenta de comensal?{' '}
                <Button
                  component={Link}
                  href="/registro"
                  variant="text"
                  color="primary"
                  sx={{
                    p: 0,
                    minWidth: 'auto',
                    fontWeight: 600,
                    textTransform: 'none',
                    verticalAlign: 'baseline',
                  }}
                >
                  Regístrate aquí
                </Button>
              </Typography>
            </Box>
          </Stack>
        </form>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Box
      sx={(theme) => ({
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        background: `radial-gradient(ellipse at top, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 70%)`,
        py: 4,
        px: 2,
      })}
    >
      <Box sx={{ position: 'absolute', top: 20, right: 20 }}>
        <ThemeToggle size="small" />
      </Box>
      <Container maxWidth="sm">
        <Suspense
          fallback={
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress color="primary" />
            </Box>
          }
        >
          <LoginForm />
        </Suspense>
      </Container>
    </Box>
  );
}
