'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import GridViewIcon from '@mui/icons-material/GridView';
import {
  IFloorPlanTable,
  IReservationDetail,
  ReservationStatusEnum,
  TableStatusEnum,
} from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { FloorPlanCanvas2D } from '@/components/floor-plan/FloorPlanCanvas2D';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/context/AuthContext';
import {
  useCheckInReservation,
  useFloorPlanLayout,
  useUpdateTableStatus,
} from '@/hooks/useFloorPlan';
import { useRestaurantReservations } from '@/hooks/useReservations';
import { formatIsoDateToDisplay, getTodayIsoDate } from '@/lib/date-utils';
import { extractErrorMessage } from '@/lib/reservation-status';
import { getTableStatusMeta, TABLE_STATUS_CONFIG } from '@/lib/table-status';

const QUICK_STATUS_BUTTONS: Array<{ status: TableStatusEnum; label: string }> = [
  { status: TableStatusEnum.AVAILABLE, label: 'Liberar' },
  { status: TableStatusEnum.RESERVED, label: 'Reservar' },
  { status: TableStatusEnum.OCCUPIED, label: 'Ocupar' },
  { status: TableStatusEnum.CLEANING, label: 'Limpiar' },
];

function getTodayDateIso(): string {
  return getTodayIsoDate();
}

function TableQuickActionsPanel({
  selectedTable,
  isPending,
  onChangeStatus,
}: {
  selectedTable: IFloorPlanTable | null;
  isPending: boolean;
  onChangeStatus: (id: string, status: TableStatusEnum) => Promise<void>;
}) {
  if (!selectedTable) {
    return (
      <Card variant="outlined" sx={{ borderRadius: 2 }}>
        <CardContent>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>Mesa Seleccionada</Typography>
          <Typography variant="body2" color="text.secondary">
            Toca cualquier mesa en el plano 2D para cambiar su estado o asignarle una reserva.
          </Typography>
        </CardContent>
      </Card>
    );
  }

  const statusMeta = getTableStatusMeta(selectedTable.status);
  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Mesa {selectedTable.identifier}</Typography>
            <Typography variant="caption" color="text.secondary">Capacidad: {selectedTable.capacity} personas</Typography>
          </Box>
          <Chip label={statusMeta.label} color={statusMeta.paletteColor} size="small" />
        </Stack>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {QUICK_STATUS_BUTTONS.map((action) => {
            const btnMeta = TABLE_STATUS_CONFIG[action.status];
            return (
              <Button
                key={action.status}
                variant={selectedTable.status === action.status ? 'contained' : 'outlined'}
                color={btnMeta.paletteColor}
                disabled={isPending}
                onClick={() => onChangeStatus(selectedTable.id, action.status)}
                sx={{ minHeight: 48, flex: '1 1 45%' }}
              >
                {action.label}
              </Button>
            );
          })}
        </Stack>
      </CardContent>
    </Card>
  );
}

function PendingArrivalsDrawer({
  reservations,
  selectedTable,
  isPending,
  onCheckIn,
}: {
  reservations: IReservationDetail[];
  selectedTable: IFloorPlanTable | null;
  isPending: boolean;
  onCheckIn: (reservationId: string) => Promise<void>;
}) {
  const pendingArrivals = reservations.filter(
    (r) => r.status === ReservationStatusEnum.CONFIRMED || r.status === ReservationStatusEnum.PENDING
  );

  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Reservas Entrantes</Typography>
        <Divider sx={{ mb: 1.5 }} />
        {pendingArrivals.length === 0 ? (
          <Typography variant="body2" color="text.secondary">No hay reservas pendientes por sentar hoy.</Typography>
        ) : (
          <Stack spacing={1.5}>
            {pendingArrivals.map((res) => (
              <Stack key={res.id} direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ p: 1.25, borderRadius: 1.5, bgcolor: 'background.default' }}>
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{res.customerName}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {res.startTime.slice(0, 5)} · {res.partySize} personas
                  </Typography>
                </Box>
                <Button variant="contained" color="success" disabled={isPending} onClick={() => onCheckIn(res.id)} sx={{ minHeight: 48 }}>
                  Sentar{selectedTable ? ` (${selectedTable.identifier})` : ''}
                </Button>
              </Stack>
            ))}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

function useHostessOperations(selectedTableId: string | null) {
  const { enqueueSnackbar } = useSnackbar();
  const updateStatus = useUpdateTableStatus();
  const checkIn = useCheckInReservation();

  const handleStatusChange = async (id: string, status: TableStatusEnum) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      enqueueSnackbar('Estado de mesa actualizado', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(extractErrorMessage(err, 'No se pudo actualizar la mesa'), { variant: 'error' });
    }
  };

  const handleCheckIn = async (reservationId: string) => {
    try {
      await checkIn.mutateAsync({ reservationId, ...(selectedTableId ? { tableId: selectedTableId } : {}) });
      enqueueSnackbar('Check-in completado en mesa', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(extractErrorMessage(err, 'No se pudo completar el check-in'), { variant: 'error' });
    }
  };

  return {
    isBusy: updateStatus.isPending || checkIn.isPending,
    handleStatusChange,
    handleCheckIn,
  };
}

function FloorPlanHeader({
  canManageFloor,
  canReturnToAdminDesign,
  todayDate,
}: {
  canManageFloor: boolean;
  canReturnToAdminDesign: boolean;
  todayDate: string;
}) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={2} sx={{ mb: 2.5 }}>
      <Stack direction="row" spacing={1} alignItems="center">
        <GridViewIcon color="primary" />
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              {canManageFloor ? 'Panel de Sala (Hostess PWA)' : 'Panel de Sala'}
            </Typography>
            {!canManageFloor && (
              <Chip label="Solo lectura" color="info" size="small" variant="outlined" />
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {canManageFloor
              ? `Control táctil en tiempo real por zonas · Turno ${formatIsoDateToDisplay(todayDate)}`
              : `Vista en tiempo real por zonas · Turno ${formatIsoDateToDisplay(todayDate)}`}
          </Typography>
        </Box>
      </Stack>
      {canReturnToAdminDesign && (
        <Button component={Link} href="/admin/sala" variant="outlined" startIcon={<ArrowBackIcon />}>
          Volver a Diseño de Sala
        </Button>
      )}
    </Stack>
  );
}

function TableReadOnlyOccupancy({ selectedTable }: { selectedTable: IFloorPlanTable }) {
  const reservation = selectedTable.currentReservation;
  if (!reservation) {
    return (
      <Typography variant="body2" color="text.secondary">
        Sin comensales asignados en este momento.
      </Typography>
    );
  }
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
        Comensal: {reservation.customerName}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {reservation.startTime.slice(0, 5)} · {reservation.partySize} personas
      </Typography>
    </Box>
  );
}

function TableReadOnlyPanel({ selectedTable }: { selectedTable: IFloorPlanTable | null }) {
  if (!selectedTable) {
    return (
      <Card variant="outlined" sx={{ borderRadius: 2 }}>
        <CardContent>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
            Detalle de Mesa
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Toca cualquier mesa en el plano 2D para consultar su estado y ocupación actual.
          </Typography>
        </CardContent>
      </Card>
    );
  }

  const statusMeta = getTableStatusMeta(selectedTable.status);
  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Mesa {selectedTable.identifier}</Typography>
            <Typography variant="caption" color="text.secondary">Capacidad: {selectedTable.capacity} personas</Typography>
          </Box>
          <Chip label={statusMeta.label} color={statusMeta.paletteColor} size="small" />
        </Stack>
        <Divider sx={{ my: 1.5 }} />
        <TableReadOnlyOccupancy selectedTable={selectedTable} />
        <Alert severity="info" variant="outlined" sx={{ mt: 2 }}>
          Modo solo lectura. El detalle de comandas por mesa estará disponible próximamente.
        </Alert>
      </CardContent>
    </Card>
  );
}

function FloorPlanSidePanel({
  canManageFloor,
  selectedTable,
  reservations,
  isBusy,
  onChangeStatus,
  onCheckIn,
}: {
  canManageFloor: boolean;
  selectedTable: IFloorPlanTable | null;
  reservations: IReservationDetail[];
  isBusy: boolean;
  onChangeStatus: (id: string, status: TableStatusEnum) => Promise<void>;
  onCheckIn: (reservationId: string) => Promise<void>;
}) {
  if (!canManageFloor) {
    return <TableReadOnlyPanel selectedTable={selectedTable} />;
  }
  return (
    <Stack spacing={2}>
      <TableQuickActionsPanel selectedTable={selectedTable} isPending={isBusy} onChangeStatus={onChangeStatus} />
      <PendingArrivalsDrawer reservations={reservations} selectedTable={selectedTable} isPending={isBusy} onCheckIn={onCheckIn} />
    </Stack>
  );
}

export default function HostessSalaPage() {
  const [todayDate] = useState(getTodayDateIso);
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const { isSuperadmin, isRestaurantAdmin, isHostess } = useAuth();
  const canManageFloor = isSuperadmin || isRestaurantAdmin || isHostess;
  const canReturnToAdminDesign = isSuperadmin || isRestaurantAdmin;

  const { data: layout, isLoading, isError } = useFloorPlanLayout({ date: todayDate });
  const { data: reservations = [] } = useRestaurantReservations(
    { date: todayDate },
    { enabled: canManageFloor }
  );
  const ops = useHostessOperations(selectedTableId);

  const zones = layout?.zones ?? [];
  const activeZoneId = zones.some((z) => z.id === selectedZoneId) ? selectedZoneId : (zones[0]?.id ?? '');
  const selectedTable = zones.flatMap((z) => z.tables).find((t) => t.id === selectedTableId) ?? null;

  return (
    <DashboardLayout>
      <FloorPlanHeader
        canManageFloor={canManageFloor}
        canReturnToAdminDesign={canReturnToAdminDesign}
        todayDate={todayDate}
      />

      {isLoading && <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>}
      {isError && <Alert severity="error">No se pudo cargar el plano operativo de sala.</Alert>}
      {!isLoading && !isError && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={8}>
            <FloorPlanCanvas2D zones={zones} activeZoneId={activeZoneId} selectedTableId={selectedTableId} onSelectZone={setSelectedZoneId} onSelectTable={(t) => setSelectedTableId(t.id)} />
          </Grid>
          <Grid item xs={12} md={4}>
            <FloorPlanSidePanel
              canManageFloor={canManageFloor}
              selectedTable={selectedTable}
              reservations={reservations}
              isBusy={ops.isBusy}
              onChangeStatus={ops.handleStatusChange}
              onCheckIn={ops.handleCheckIn}
            />
          </Grid>
        </Grid>
      )}
    </DashboardLayout>
  );
}
