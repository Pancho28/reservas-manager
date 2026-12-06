'use client';

import React from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import EventNoteIcon from '@mui/icons-material/EventNote';
import { IReservationDetail } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { PublicPageShell } from '@/components/layout/PublicPageShell';
import { ReservationListCard } from '@/components/reservations/ReservationListCard';
import {
  useCancelReservationByToken,
  useMyReservations,
} from '@/hooks/useReservations';
import { extractErrorMessage } from '@/lib/reservation-status';

function MyReservationsContent({
  reservations,
  isLoading,
  isError,
  isCancelling,
  onCancel,
}: {
  reservations: IReservationDetail[] | undefined;
  isLoading: boolean;
  isError: boolean;
  isCancelling: boolean;
  onCancel: (token: string) => void;
}) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (isError) {
    return (
      <Alert severity="error">
        No pudimos cargar tu historial de reservas. Intenta nuevamente.
      </Alert>
    );
  }
  if (!reservations || reservations.length === 0) {
    return (
      <Alert severity="info">
        Aún no tienes reservas registradas. Explora los restaurantes disponibles para reservar tu próxima mesa.
      </Alert>
    );
  }
  return (
    <Stack spacing={2}>
      {reservations.map((reservation) => (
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

export default function MisReservasPage() {
  const { enqueueSnackbar } = useSnackbar();
  const { data: reservations, isLoading, isError } = useMyReservations();
  const cancelMutation = useCancelReservationByToken();

  const handleCancel = async (token: string) => {
    try {
      await cancelMutation.mutateAsync({ token });
      enqueueSnackbar('Reserva cancelada correctamente', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(extractErrorMessage(error, 'No se pudo cancelar la reserva'), {
        variant: 'error',
      });
    }
  };

  return (
    <PublicPageShell activeRoute="my-reservations">
      <Box sx={{ mb: 3 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
          <EventNoteIcon color="primary" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Mis Reservas
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Consulta tu historial de reservas pasadas y próximas, o cancela reservas activas.
        </Typography>
      </Box>

      <MyReservationsContent
        reservations={reservations}
        isLoading={isLoading}
        isError={isError}
        isCancelling={cancelMutation.isPending}
        onCancel={handleCancel}
      />
    </PublicPageShell>
  );
}
