'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Stack,
  TextField,
  Toolbar,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EventNoteIcon from '@mui/icons-material/EventNote';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import { cancelReservationSchema, IManageReservationDetail } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import {
  useCancelReservationByToken,
  useManageReservation,
} from '@/hooks/useReservations';
import { formatIsoDateToDisplay } from '@/lib/date-utils';
import {
  extractErrorMessage,
  getReservationStatusMeta,
} from '@/lib/reservation-status';

function ManageReservationTopBar() {
  return (
    <AppBar position="sticky" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <Toolbar sx={{ justifyContent: 'space-between', maxWidth: 960, width: '100%', mx: 'auto' }}>
        <Button component={Link} href="/" startIcon={<ArrowBackIcon />} color="inherit">
          Volver al marketplace
        </Button>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, display: { xs: 'none', sm: 'block' } }}>
          Autogestión de Reserva
        </Typography>
        <ThemeToggle />
      </Toolbar>
    </AppBar>
  );
}

function ReservationSummaryCard({ reservation }: { reservation: IManageReservationDetail }) {
  const statusMeta = getReservationStatusMeta(reservation.status);
  const details = [
    { label: 'Titular', value: reservation.customerName },
    { label: 'Fecha', value: formatIsoDateToDisplay(reservation.reservationDate) },
    { label: 'Horario', value: `${reservation.startTime.slice(0, 5)} - ${reservation.endTime.slice(0, 5)}` },
    { label: 'Comensales', value: `${reservation.partySize} ${reservation.partySize === 1 ? 'persona' : 'personas'}` },
  ];

  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent sx={{ p: 3 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={2} sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>
              {reservation.restaurant.name}
            </Typography>
            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.5 }}>
              <LocationOnIcon fontSize="small" color="action" />
              <Typography variant="body2" color="text.secondary">
                {reservation.restaurant.address}
              </Typography>
            </Stack>
          </Box>
          <Chip label={statusMeta.label} color={statusMeta.color} sx={{ fontWeight: 600 }} />
        </Stack>
        <Divider sx={{ my: 2 }} />
        <Stack spacing={1}>
          {details.map((row) => (
            <Typography key={row.label} variant="body1">
              <strong>{row.label}:</strong> {row.value}
            </Typography>
          ))}
          {reservation.notes && (
            <Typography variant="body2" color="text.secondary">
              <strong>Notas:</strong> {reservation.notes}
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function CancelReservationCard({
  reason,
  reasonError,
  isPending,
  onReasonChange,
  onCancel,
}: {
  reason: string;
  reasonError: string | null;
  isPending: boolean;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
}) {
  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
          ¿Necesitas cancelar tu mesa?
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Liberar tu reserva con anticipación permite que otros comensales puedan disfrutar el horario.
        </Typography>
        <Stack spacing={2}>
          <TextField
            label="Motivo de cancelación (opcional)"
            value={reason}
            onChange={(e) => onReasonChange(e.target.value)}
            inputProps={{ maxLength: 300 }}
            error={Boolean(reasonError)}
            helperText={reasonError || `${reason.length}/300 caracteres`}
            multiline
            minRows={2}
            fullWidth
          />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="contained" color="error" disabled={isPending} onClick={onCancel}>
              {isPending ? 'Cancelando...' : 'Cancelar Reserva'}
            </Button>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

function ManageReservationContent({
  reservation,
  isLoading,
  isError,
  reason,
  reasonError,
  isPending,
  onReasonChange,
  onCancel,
}: {
  reservation: IManageReservationDetail | undefined;
  isLoading: boolean;
  isError: boolean;
  reason: string;
  reasonError: string | null;
  isPending: boolean;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
}) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (isError || !reservation) {
    return (
      <Alert severity="error">
        No encontramos una reserva asociada a este enlace de autogestión.
      </Alert>
    );
  }
  return (
    <Stack spacing={3}>
      <ReservationSummaryCard reservation={reservation} />
      {reservation.canCancel ? (
        <CancelReservationCard
          reason={reason}
          reasonError={reasonError}
          isPending={isPending}
          onReasonChange={onReasonChange}
          onCancel={onCancel}
        />
      ) : (
        <Alert severity="info">Esta reserva ya no admite cancelaciones desde la web.</Alert>
      )}
    </Stack>
  );
}

export default function ManageReservationPage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === 'string' ? params.token : '';
  const { enqueueSnackbar } = useSnackbar();
  const { data: reservation, isLoading, isError } = useManageReservation(token);
  const cancelMutation = useCancelReservationByToken();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);

  const handleCancel = async () => {
    const trimmed = reason.trim();
    const parsed = cancelReservationSchema.safeParse(trimmed ? { cancellationReason: trimmed } : {});
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Motivo de cancelación inválido';
      setReasonError(message);
      enqueueSnackbar(message, { variant: 'warning' });
      return;
    }
    try {
      await cancelMutation.mutateAsync({
        token,
        ...(parsed.data.cancellationReason ? { cancellationReason: parsed.data.cancellationReason } : {}),
      });
      setReasonError(null);
      enqueueSnackbar('Reserva cancelada correctamente', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(extractErrorMessage(error, 'No se pudo cancelar la reserva'), {
        variant: 'error',
      });
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', pb: 6 }}>
      <ManageReservationTopBar />
      <Container maxWidth="md" sx={{ pt: 4 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
          <EventNoteIcon color="primary" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Detalle de tu Reserva
          </Typography>
        </Stack>
        <ManageReservationContent
          reservation={reservation}
          isLoading={isLoading}
          isError={isError}
          reason={reason}
          reasonError={reasonError}
          isPending={cancelMutation.isPending}
          onReasonChange={(val) => {
            setReason(val);
            setReasonError(null);
          }}
          onCancel={handleCancel}
        />
      </Container>
    </Box>
  );
}
