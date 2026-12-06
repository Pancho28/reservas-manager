'use client';

import React, { useState, Suspense } from 'react';
import { useRouter } from 'next/navigation';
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
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import HowToRegIcon from '@mui/icons-material/HowToReg';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import { useSnackbar } from 'notistack';
import {
  EMAIL_ALREADY_EXISTS_MESSAGE,
  ERROR_CODES,
  registerCustomerSchema,
  RegisterCustomerInput,
} from '@reservas/shared';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/common/ThemeToggle';

function RegisterForm() {
  const router = useRouter();
  const { registerUser } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterCustomerInput>({
    resolver: zodResolver(registerCustomerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (data: RegisterCustomerInput) => {
    const result = await registerUser(data);

    if (result.success) {
      enqueueSnackbar('¡Cuenta creada exitosamente! Bienvenido', { variant: 'success' });
      router.push('/');
      return;
    }

    if (result.code === ERROR_CODES.EMAIL_ALREADY_EXISTS) {
      const duplicateMessage = result.error || EMAIL_ALREADY_EXISTS_MESSAGE;
      setError('email', { type: 'server', message: duplicateMessage });
      enqueueSnackbar(duplicateMessage, { variant: 'error' });
      return;
    }

    console.error('[RegistroPage] Error detallado de registro:', result.error);
    const rawError = result.error || '';
    const cleanError =
      rawError &&
      !rawError.includes('[E-') &&
      !rawError.includes('rechazó') &&
      !rawError.includes('Gateway')
        ? rawError.replace(/\s*\[E-\d+\]/gi, '').trim()
        : 'No se pudo crear la cuenta de comensal. Por favor verifique los datos e intente nuevamente.';
    enqueueSnackbar(cleanError, { variant: 'error' });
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
              alignItems: 'center',
              gap: 1,
              textDecoration: 'none',
              color: 'inherit',
              mb: 2.5,
              cursor: 'pointer',
              transition: 'opacity 0.2s ease, transform 0.2s ease',
              '&:hover': {
                opacity: 0.85,
                transform: 'translateY(-1px)',
              },
            }}
          >
            <RestaurantMenuIcon sx={{ fontSize: 24, color: 'primary.main' }} />
            <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: -0.2 }}>
              ReservasManager
            </Typography>
          </Box>

          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              mb: 1.5,
            }}
          >
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 52,
                height: 52,
                borderRadius: 3,
                bgcolor: 'action.hover',
                color: 'primary.main',
                border: 1,
                borderColor: 'primary.main',
              }}
            >
              <HowToRegIcon sx={{ fontSize: 30 }} />
            </Box>
          </Box>
          <Typography variant="h1" sx={{ fontSize: '1.85rem', fontWeight: 700, mb: 1 }}>
            Crear Cuenta de Comensal
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Accede a reservas prioritarias y consolida tu historial gastronómico
          </Typography>
        </Box>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Stack spacing={2.5}>
            {/* Nombre Completo */}
            <Box>
              <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 500, color: 'text.primary' }}>
                Nombre Completo
              </Typography>
              <TextField
                fullWidth
                id="fullName"
                placeholder="Carlos Mendoza"
                autoComplete="name"
                {...register('fullName')}
                error={!!errors.fullName}
                helperText={errors.fullName?.message}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <PersonOutlineIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>

            {/* Correo Electrónico */}
            <Box>
              <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 500, color: 'text.primary' }}>
                Correo Electrónico
              </Typography>
              <TextField
                fullWidth
                id="email"
                type="email"
                placeholder="ejemplo@correo.com"
                autoComplete="email"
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

            {/* Teléfono */}
            <Box>
              <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 500, color: 'text.primary' }}>
                Teléfono de Contacto (Opcional)
              </Typography>
              <TextField
                fullWidth
                id="phone"
                type="tel"
                placeholder="+58 412 1234567"
                autoComplete="tel"
                inputProps={{ inputMode: 'tel', maxLength: 30 }}
                {...register('phone')}
                error={!!errors.phone}
                helperText={
                  errors.phone?.message ||
                  'Solo números y prefijo internacional, ej. +58 412 1234567'
                }
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <PhoneOutlinedIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
              />
            </Box>

            {/* Contraseña */}
            <Box>
              <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 500, color: 'text.primary' }}>
                Contraseña
              </Typography>
              <TextField
                fullWidth
                id="password"
                placeholder="••••••••••••"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('password')}
                error={!!errors.password}
                helperText={
                  errors.password?.message ||
                  'Mínimo 8 caracteres, combinando al menos una letra y un número.'
                }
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

            {/* Confirmar Contraseña */}
            <Box>
              <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 500, color: 'text.primary' }}>
                Confirmar Contraseña
              </Typography>
              <TextField
                fullWidth
                id="confirmPassword"
                placeholder="••••••••••••"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('confirmPassword')}
                error={!!errors.confirmPassword}
                helperText={errors.confirmPassword?.message}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlinedIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        edge="end"
                        sx={{ color: 'text.secondary' }}
                        aria-label="mostrar u ocultar confirmación de contraseña"
                      >
                        {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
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
                mt: 1,
                py: 1.5,
                fontSize: '1rem',
                fontWeight: 600,
              }}
            >
              {isSubmitting ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                'Crear Cuenta'
              )}
            </Button>

            <Box sx={{ textAlign: 'center', pt: 1 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                ¿Ya posees una cuenta?{' '}
                <Button
                  component={Link}
                  href="/login"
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
                  Inicia sesión aquí
                </Button>
              </Typography>
            </Box>
          </Stack>
        </form>
      </CardContent>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <Box
      sx={(theme) => ({
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        background: `radial-gradient(ellipse at top, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 70%)`,
        py: 6,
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
          <RegisterForm />
        </Suspense>
      </Container>
    </Box>
  );
}
