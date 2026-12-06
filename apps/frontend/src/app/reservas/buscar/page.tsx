'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import { guestLookupSchema, IGuestReservationLookupResponse } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { PublicPageShell } from '@/components/layout/PublicPageShell';
import { ReservationListCard } from '@/components/reservations/ReservationListCard';
import { useAuth } from '@/context/AuthContext';
import {
  useCancelReservationByToken,
  useLookupGuestReservations,
} from '@/hooks/useReservations';
import { extractErrorMessage } from '@/lib/reservation-status';

const LOGIN_REDIRECT_DELAY_MS = 1800;

function LookupResultSection({
  result,
  isCancelling,
  onCancel,
}: {
  result: IGuestReservationLookupResponse | null;
  isCancelling: boolean;
  onCancel: (token: string) => void;
}) {
  if (!result || result.requiresLogin) return null;

  if (result.reservations.length === 0) {
    return (
      <Card variant="outlined" sx={{ borderRadius: 2 }}>
        <CardContent sx={{ p: 3 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
          >
            <Typography variant="body2" color="text.secondary">
              No encontramos reservas como invitado asociadas a ese correo electrónico.
            </Typography>
            <Button component={Link} href="/" variant="outlined" size="small">
              Explorar Restaurantes
            </Button>
          </Stack>
        </CardContent>
      </Card>
    );
  }

  return (
    <Stack spacing={2}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
        Reservas encontradas como invitado ({result.reservations.length})
      </Typography>
      {result.reservations.map((reservation) => (
        <ReservationListCard
          key={reservation.id}
          reservation={reservation}
          isCancelling={isCancelling}
          onCancel={onCancel}
        />
      ))}
    </Stack>
  );
}

function LookupEmailForm({
  emailInput,
  emailError,
  isPending,
  onEmailChange,
  onSubmit,
}: {
  emailInput: string;
  emailError: string | null;
  isPending: boolean;
  onEmailChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  return (
    <Card variant="outlined" sx={{ mb: 3, borderRadius: 2 }}>
      <CardContent sx={{ p: 3 }}>
        <Box component="form" onSubmit={onSubmit} noValidate>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-start' }}>
            <TextField
              label="Correo electrónico"
              type="email"
              value={emailInput}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="tu-correo@ejemplo.com"
              error={Boolean(emailError)}
              helperText={
                emailError || 'Ingresa el correo con el que realizaste tu reserva (ej. nombre@correo.com)'
              }
              inputProps={{ inputMode: 'email' }}
              fullWidth
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              disabled={isPending}
              startIcon={isPending ? <CircularProgress size={18} color="inherit" /> : <SearchIcon />}
              sx={{ minWidth: 190, height: 56 }}
            >
              {isPending ? 'Buscando...' : 'Buscar reservas'}
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function BuscarReservasPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const lookupMutation = useLookupGuestReservations();
  const cancelMutation = useCancelReservationByToken();

  const [emailInput, setEmailInput] = useState('');
  const [lastEmail, setLastEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [result, setResult] = useState<IGuestReservationLookupResponse | null>(null);

  useEffect(() => {
    if (!result?.requiresLogin) return;
    const timerId = setTimeout(() => {
      router.push('/login?returnUrl=/mis-reservas');
    }, LOGIN_REDIRECT_DELAY_MS);
    return () => clearTimeout(timerId);
  }, [result, router]);

  const executeLookup = async (email: string, notify: boolean) => {
    const response = await lookupMutation.mutateAsync({ email });
    setResult(response);
    if (!notify) return;
    if (response.requiresLogin) {
      const loginMessage =
        response.message || 'Este correo ya tiene una cuenta registrada. Inicia sesión para ver tus reservas.';
      enqueueSnackbar(loginMessage, { variant: 'warning' });
      return;
    }
    if (response.reservations.length === 0) {
      enqueueSnackbar('No encontramos reservas como invitado asociadas a ese correo.', { variant: 'warning' });
      return;
    }
    enqueueSnackbar('Se encontraron reservas asociadas a tu correo.', { variant: 'success' });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = guestLookupSchema.safeParse({ email: emailInput });
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Ingresa un correo electrónico válido';
      setEmailError(message);
      enqueueSnackbar(message, { variant: 'warning' });
      return;
    }
    setEmailError(null);
    setLastEmail(parsed.data.email);
    try {
      await executeLookup(parsed.data.email, true);
    } catch (error) {
      enqueueSnackbar(extractErrorMessage(error, 'No se pudo consultar tus reservas'), { variant: 'error' });
    }
  };

  const handleCancel = async (token: string) => {
    try {
      await cancelMutation.mutateAsync({ token });
      enqueueSnackbar('Reserva cancelada correctamente', { variant: 'success' });
      if (lastEmail) await executeLookup(lastEmail, false);
    } catch (error) {
      enqueueSnackbar(extractErrorMessage(error, 'No se pudo cancelar la reserva'), { variant: 'error' });
    }
  };

  return (
    <PublicPageShell activeRoute="find-reservation">
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>Buscar Reservas por Correo</Typography>
        <Typography variant="body2" color="text.secondary">
          Si reservaste como invitado sin crear una cuenta, ingresa tu correo electrónico para consultar o cancelar tus reservas.
        </Typography>
      </Box>
      {isAuthenticated && (
        <Alert severity="info" sx={{ mb: 3 }} action={<Button component={Link} href="/mis-reservas" color="inherit" size="small" sx={{ fontWeight: 700 }}>Ir a Mis Reservas</Button>}>
          Ya tienes una sesión iniciada. Puedes ver tu historial completo en Mis Reservas.
        </Alert>
      )}
      <LookupEmailForm
        emailInput={emailInput}
        emailError={emailError}
        isPending={lookupMutation.isPending}
        onEmailChange={(value) => {
          setEmailInput(value);
          setEmailError(null);
        }}
        onSubmit={handleSubmit}
      />
      <LookupResultSection result={result} isCancelling={cancelMutation.isPending} onCancel={handleCancel} />
    </PublicPageShell>
  );
}
