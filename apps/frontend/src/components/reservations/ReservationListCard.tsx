'use client';

import React from 'react';
import Link from 'next/link';
import { Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { IReservationDetail } from '@reservas/shared';
import { formatIsoDateToDisplay } from '@/lib/date-utils';
import { getReservationStatusMeta, isReservationActiveStatus } from '@/lib/reservation-status';

interface ReservationListCardProps {
  reservation: IReservationDetail;
  isCancelling: boolean;
  onCancel: (token: string) => void;
}

export function ReservationListCard({
  reservation,
  isCancelling,
  onCancel,
}: ReservationListCardProps) {
  const statusMeta = getReservationStatusMeta(reservation.status);
  const paxLabel = `${reservation.partySize} ${reservation.partySize === 1 ? 'persona' : 'personas'}`;

  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent sx={{ p: 2.5 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
        >
          <Box>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 0.75 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {reservation.restaurantName}
              </Typography>
              <Chip label={statusMeta.label} color={statusMeta.color} size="small" />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {formatIsoDateToDisplay(reservation.reservationDate)} · {reservation.startTime.slice(0, 5)} · {paxLabel}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              component={Link}
              href={`/reservas/gestionar/${reservation.manageToken}`}
              variant="outlined"
              size="small"
              endIcon={<OpenInNewIcon fontSize="small" />}
            >
              Ver detalle
            </Button>
            {isReservationActiveStatus(reservation.status) && (
              <Button
                variant="contained"
                color="error"
                size="small"
                disabled={isCancelling}
                onClick={() => onCancel(reservation.manageToken)}
              >
                Cancelar
              </Button>
            )}
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
