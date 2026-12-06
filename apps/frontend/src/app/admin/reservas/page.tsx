'use client';

import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import BookOnlineIcon from '@mui/icons-material/BookOnline';
import { IReservationDetail, ReservationStatusEnum } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { DateField } from '@/components/common/DateField';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  useRestaurantReservations,
  useUpdateReservationStatus,
} from '@/hooks/useReservations';
import { formatIsoDateToDisplay } from '@/lib/date-utils';
import {
  extractErrorMessage,
  getReservationStatusMeta,
  isReservationActiveStatus,
  RESERVATION_STATUS_CONFIG,
} from '@/lib/reservation-status';

function AdminReservationsFilters({
  dateFilter,
  statusFilter,
  onDateChange,
  onStatusChange,
  onClear,
}: {
  dateFilter: string;
  statusFilter: string;
  onDateChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
        <DateField
          label="Fecha"
          value={dateFilter}
          onChange={onDateChange}
          size="small"
          sx={{ minWidth: 190 }}
        />
        <TextField select label="Estado" value={statusFilter} onChange={(e) => onStatusChange(e.target.value)} size="small" sx={{ minWidth: 200 }}>
          <MenuItem value="">Todos los estados</MenuItem>
          {Object.entries(RESERVATION_STATUS_CONFIG).map(([statusKey, meta]) => (
            <MenuItem key={statusKey} value={statusKey}>
              {meta.label}
            </MenuItem>
          ))}
        </TextField>
        {(dateFilter || statusFilter) && <Button variant="text" onClick={onClear}>Limpiar filtros</Button>}
      </Stack>
    </Paper>
  );
}

function ReservationRowActions({
  reservation,
  isPending,
  onChangeStatus,
}: {
  reservation: IReservationDetail;
  isPending: boolean;
  onChangeStatus: (id: string, status: ReservationStatusEnum) => void;
}) {
  if (!isReservationActiveStatus(reservation.status)) {
    return (
      <Typography variant="caption" color="text.secondary">
        Cerrada
      </Typography>
    );
  }
  return (
    <Stack direction="row" spacing={1}>
      <Button size="small" variant="contained" color="success" disabled={isPending} onClick={() => onChangeStatus(reservation.id, ReservationStatusEnum.ATTENDED)}>
        Check-in
      </Button>
      <Button size="small" variant="outlined" color="warning" disabled={isPending} onClick={() => onChangeStatus(reservation.id, ReservationStatusEnum.NO_SHOW)}>
        No-Show
      </Button>
      <Button size="small" variant="outlined" color="error" disabled={isPending} onClick={() => onChangeStatus(reservation.id, ReservationStatusEnum.CANCELLED)}>
        Cancelar
      </Button>
    </Stack>
  );
}

function ReservationBookRow({
  item,
  isPending,
  onChangeStatus,
}: {
  item: IReservationDetail;
  isPending: boolean;
  onChangeStatus: (id: string, status: ReservationStatusEnum) => void;
}) {
  const statusMeta = getReservationStatusMeta(item.status);
  return (
    <TableRow hover>
      <TableCell>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{item.customerName}</Typography>
        <Chip label={item.userId ? 'Registrado' : 'Invitado'} size="small" variant="outlined" sx={{ mt: 0.5 }} />
      </TableCell>
      <TableCell>
        <Typography variant="body2">{item.customerEmail}</Typography>
        {item.customerPhone && (
          <Typography variant="caption" color="text.secondary">{item.customerPhone}</Typography>
        )}
      </TableCell>
      <TableCell>
        <Typography variant="body2">{formatIsoDateToDisplay(item.reservationDate)} · {item.startTime.slice(0, 5)}</Typography>
      </TableCell>
      <TableCell>{item.partySize}</TableCell>
      <TableCell>
        <Chip label={statusMeta.label} color={statusMeta.color} size="small" />
      </TableCell>
      <TableCell align="right">
        <ReservationRowActions reservation={item} isPending={isPending} onChangeStatus={onChangeStatus} />
      </TableCell>
    </TableRow>
  );
}

function ReservationsBookTable({
  reservations,
  isPending,
  onChangeStatus,
}: {
  reservations: IReservationDetail[];
  isPending: boolean;
  onChangeStatus: (id: string, status: ReservationStatusEnum) => void;
}) {
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Comensal</TableCell>
            <TableCell>Contacto</TableCell>
            <TableCell>Fecha y Hora</TableCell>
            <TableCell>Personas</TableCell>
            <TableCell>Estado</TableCell>
            <TableCell align="right">Acciones</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {reservations.map((item) => (
            <ReservationBookRow key={item.id} item={item} isPending={isPending} onChangeStatus={onChangeStatus} />
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function AdminReservasBody({
  reservations,
  isLoading,
  isError,
  isPending,
  onChangeStatus,
}: {
  reservations: IReservationDetail[] | undefined;
  isLoading: boolean;
  isError: boolean;
  isPending: boolean;
  onChangeStatus: (id: string, status: ReservationStatusEnum) => void;
}) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (isError) {
    return <Alert severity="error">No se pudo cargar el libro de reservas del restaurante.</Alert>;
  }
  if (!reservations || reservations.length === 0) {
    return <Alert severity="info">No hay reservas registradas para los filtros seleccionados.</Alert>;
  }
  return <ReservationsBookTable reservations={reservations} isPending={isPending} onChangeStatus={onChangeStatus} />;
}

export default function AdminReservasPage() {
  const { enqueueSnackbar } = useSnackbar();
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const { data: reservations, isLoading, isError } = useRestaurantReservations({
    ...(dateFilter ? { date: dateFilter } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
  });
  const updateStatusMutation = useUpdateReservationStatus();

  const handleStatusUpdate = async (id: string, status: ReservationStatusEnum) => {
    try {
      await updateStatusMutation.mutateAsync({ id, status });
      enqueueSnackbar('Estado de la reserva actualizado', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(extractErrorMessage(error, 'No se pudo actualizar el estado'), { variant: 'error' });
    }
  };

  return (
    <DashboardLayout>
      <Box sx={{ mb: 3 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
          <BookOnlineIcon color="primary" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Libro de Reservas</Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Control operativo diario de llegadas, confirmaciones, inasistencias y cancelaciones.
        </Typography>
      </Box>
      <AdminReservationsFilters
        dateFilter={dateFilter}
        statusFilter={statusFilter}
        onDateChange={setDateFilter}
        onStatusChange={setStatusFilter}
        onClear={() => {
          setDateFilter('');
          setStatusFilter('');
        }}
      />
      <AdminReservasBody
        reservations={reservations}
        isLoading={isLoading}
        isError={isError}
        isPending={updateStatusMutation.isPending}
        onChangeStatus={handleStatusUpdate}
      />
    </DashboardLayout>
  );
}
