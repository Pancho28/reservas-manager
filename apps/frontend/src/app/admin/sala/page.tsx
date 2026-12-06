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
  Grid,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import GridViewIcon from '@mui/icons-material/GridView';
import SaveIcon from '@mui/icons-material/Save';
import TableBarIcon from '@mui/icons-material/TableBar';
import { createTableSchema, IFloorPlanTable, IFloorPlanZone } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { ConfirmDeleteZoneDialog } from '@/components/floor-plan/ConfirmDeleteZoneDialog';
import { FloorPlanCanvas2D } from '@/components/floor-plan/FloorPlanCanvas2D';
import { TableFormDialog } from '@/components/floor-plan/TableFormDialog';
import { ZoneFormDialog } from '@/components/floor-plan/ZoneFormDialog';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  useBatchUpdateTablePositions,
  useCreateTable,
  useCreateZone,
  useDeleteZone,
  useFloorPlanLayout,
  useUpdateTable,
  useUpdateZone,
} from '@/hooks/useFloorPlan';
import { computeDefaultTablePosition, IGridPoint } from '@/lib/floor-plan-geometry';
import { extractErrorMessage } from '@/lib/reservation-status';

interface ZoneDialogState {
  open: boolean;
  mode: 'create' | 'edit';
  zone: IFloorPlanZone | null;
}

interface TableDialogState {
  open: boolean;
  mode: 'create' | 'edit';
  table: IFloorPlanTable | null;
}

function computeNextPendingPositions(
  prev: Record<string, IGridPoint>,
  zones: IFloorPlanZone[],
  tableId: string,
  gridX: number,
  gridY: number
): Record<string, IGridPoint> {
  const original = zones.flatMap((z) => z.tables).find((t) => t.id === tableId);
  const next = { ...prev };
  if (original && original.gridX === gridX && original.gridY === gridY) {
    delete next[tableId];
    return next;
  }
  next[tableId] = { gridX, gridY };
  return next;
}

function ZonesListCard({
  zones,
  isBusy,
  onEditZone,
  onRequestDeleteZone,
}: {
  zones: IFloorPlanZone[];
  isBusy: boolean;
  onEditZone: (zone: IFloorPlanZone) => void;
  onRequestDeleteZone: (zone: IFloorPlanZone) => void;
}) {
  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>Zonas del Restaurante</Typography>
        {zones.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Aún no hay zonas creadas. Usa &quot;Crear Zona&quot; para configurar tu primer ambiente.
          </Typography>
        ) : (
          <Stack spacing={1}>
            {zones.map((zone) => {
              const hasTables = zone.tables.length > 0;
              return (
                <Stack key={zone.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 1.5, py: 0.75, borderRadius: 1.5, bgcolor: 'background.default' }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                    <Chip label={`#${zone.displayOrder}`} size="small" variant="outlined" />
                    <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{zone.name}</Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Chip label={`${zone.tables.length} mesas`} size="small" />
                    <IconButton size="small" aria-label={`Editar zona ${zone.name}`} disabled={isBusy} onClick={() => onEditZone(zone)}>
                      <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                    <Tooltip title={hasTables ? 'Mueve las mesas a otra zona antes de eliminarla' : 'Eliminar zona'}>
                      <span>
                        <IconButton size="small" aria-label={`Eliminar zona ${zone.name}`} disabled={isBusy || hasTables} onClick={() => onRequestDeleteZone(zone)}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                </Stack>
              );
            })}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

function PendingPositionsBar({
  pendingCount,
  isBusy,
  onDiscard,
  onSave,
}: {
  pendingCount: number;
  isBusy: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  if (pendingCount === 0) return null;

  return (
    <Card variant="outlined" sx={{ mb: 2, borderRadius: 2, borderColor: 'warning.main' }}>
      <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, py: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {pendingCount} {pendingCount === 1 ? 'mesa' : 'mesas'} con cambios de posición sin guardar
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="outlined" color="inherit" disabled={isBusy} onClick={onDiscard}>
            Descartar cambios
          </Button>
          <Button size="small" variant="contained" color="primary" startIcon={<SaveIcon />} disabled={isBusy} onClick={onSave}>
            Guardar posiciones
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

function SelectedTableCard({
  table,
  displayCoords,
  zoneName,
  isBusy,
  onEdit,
  onToggleActive,
}: {
  table: IFloorPlanTable;
  displayCoords: IGridPoint;
  zoneName: string;
  isBusy: boolean;
  onEdit: () => void;
  onToggleActive: (id: string, isActive: boolean) => Promise<boolean>;
}) {
  return (
    <Card variant="outlined" sx={{ mt: 2, borderRadius: 2 }}>
      <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Mesa {table.identifier} · {table.capacity} personas
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {zoneName} · Posición 2D: X={displayCoords.gridX}, Y={displayCoords.gridY}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" size="small" startIcon={<EditOutlinedIcon />} disabled={isBusy} onClick={onEdit}>
            Editar mesa
          </Button>
          <Button variant="outlined" size="small" color={table.isActive ? 'warning' : 'success'} disabled={isBusy} onClick={() => onToggleActive(table.id, !table.isActive)}>
            {table.isActive ? 'Desactivar mesa' : 'Reactivar mesa'}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

function AdminSalaHeader({
  hasZones,
  isBusy,
  onOpenCreateZone,
  onOpenCreateTable,
}: {
  hasZones: boolean;
  isBusy: boolean;
  onOpenCreateZone: () => void;
  onOpenCreateTable: () => void;
}) {
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={2} sx={{ mb: 3 }}>
      <Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <TableBarIcon color="primary" />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Plano de Sala &amp; Zonificación 2D</Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          Crea zonas o mesas mediante modales y mueve mesas en borrador antes de guardar posiciones.
        </Typography>
      </Box>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        <Button variant="outlined" startIcon={<AddIcon />} disabled={isBusy} onClick={onOpenCreateZone}>Crear Zona</Button>
        <Button variant="outlined" startIcon={<AddIcon />} disabled={isBusy || !hasZones} onClick={onOpenCreateTable}>Nueva Mesa</Button>
        <Button component={Link} href="/hostess/sala" variant="outlined" startIcon={<GridViewIcon />}>Abrir Panel Hostess</Button>
      </Stack>
    </Stack>
  );
}

function useSalaDesignerActions() {
  const { enqueueSnackbar } = useSnackbar();
  const createZone = useCreateZone();
  const updateZone = useUpdateZone();
  const deleteZone = useDeleteZone();
  const createTable = useCreateTable();
  const updateTable = useUpdateTable();
  const batchUpdatePositions = useBatchUpdateTablePositions();

  const runAction = async (fn: () => Promise<unknown>, successMsg: string, fallbackErr: string): Promise<boolean> => {
    try {
      await fn();
      enqueueSnackbar(successMsg, { variant: 'success' });
      return true;
    } catch (err) {
      enqueueSnackbar(extractErrorMessage(err, fallbackErr), { variant: 'error' });
      return false;
    }
  };

  return {
    isBusy:
      createZone.isPending ||
      updateZone.isPending ||
      deleteZone.isPending ||
      createTable.isPending ||
      updateTable.isPending ||
      batchUpdatePositions.isPending,
    handleCreateZone: (name: string, displayOrder: number) =>
      runAction(() => createZone.mutateAsync({ name, displayOrder }), 'Zona creada correctamente', 'No se pudo crear la zona'),
    handleUpdateZone: (id: string, data: { name: string; displayOrder: number }) =>
      runAction(() => updateZone.mutateAsync({ id, ...data }), 'Zona actualizada correctamente', 'No se pudo actualizar la zona'),
    handleDeleteZone: (id: string) =>
      runAction(() => deleteZone.mutateAsync({ id }), 'Zona eliminada', 'No se pudo eliminar la zona'),
    handleCreateTable: (input: { zoneId: string; identifier: string; capacity: number; gridX: number; gridY: number }) =>
      runAction(() => createTable.mutateAsync(input), 'Mesa creada correctamente', 'No se pudo crear la mesa'),
    handleUpdateTable: (id: string, data: { zoneId?: string; identifier?: string; capacity?: number; isActive?: boolean }) =>
      runAction(() => updateTable.mutateAsync({ id, ...data }), 'Mesa actualizada correctamente', 'No se pudo actualizar la mesa'),
    handleSavePositions: (positions: Record<string, IGridPoint>) =>
      runAction(
        () =>
          batchUpdatePositions.mutateAsync(
            Object.entries(positions).map(([id, pos]) => ({ id, gridX: pos.gridX, gridY: pos.gridY }))
          ),
        'Posiciones de mesas guardadas',
        'No se pudieron guardar las posiciones'
      ),
    handleToggleTable: (id: string, isActive: boolean) =>
      runAction(() => updateTable.mutateAsync({ id, isActive }), 'Mesa actualizada', 'No se pudo actualizar la mesa'),
  };
}

export default function AdminSalaPage() {
  const { data, isLoading, isError } = useFloorPlanLayout({ includeInactive: true });
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [zoneDialog, setZoneDialog] = useState<ZoneDialogState>({ open: false, mode: 'create', zone: null });
  const [tableDialog, setTableDialog] = useState<TableDialogState>({ open: false, mode: 'create', table: null });
  const [zoneToDelete, setZoneToDelete] = useState<IFloorPlanZone | null>(null);
  const [pendingPositions, setPendingPositions] = useState<Record<string, IGridPoint>>({});
  const actions = useSalaDesignerActions();

  const zones = data?.zones ?? [];
  const activeZoneId = zones.some((z) => z.id === selectedZoneId) ? selectedZoneId : (zones[0]?.id ?? '');
  const selectedTable = zones.flatMap((z) => z.tables).find((t) => t.id === selectedTableId) ?? null;
  const selectedTableZoneName = zones.find((z) => z.id === selectedTable?.zoneId)?.name ?? 'Zona';
  const selectedTableCoords = selectedTable ? (pendingPositions[selectedTable.id] ?? { gridX: selectedTable.gridX, gridY: selectedTable.gridY }) : null;

  const handleZoneSubmit = (payload: { name: string; displayOrder: number }) =>
    zoneDialog.mode === 'edit' && zoneDialog.zone
      ? actions.handleUpdateZone(zoneDialog.zone.id, payload)
      : actions.handleCreateZone(payload.name, payload.displayOrder);

  const handleTableSubmit = (payload: { zoneId: string; identifier: string; capacity: number; isActive?: boolean }) => {
    if (tableDialog.mode === 'edit' && tableDialog.table) {
      return actions.handleUpdateTable(tableDialog.table.id, payload);
    }
    const targetZone = zones.find((z) => z.id === payload.zoneId);
    const defaultPos = computeDefaultTablePosition(targetZone?.tables ?? []);
    return actions.handleCreateTable(createTableSchema.parse({ ...payload, ...defaultPos }));
  };

  const handleConfirmSavePositions = async () => {
    const saved = await actions.handleSavePositions(pendingPositions);
    if (saved) setPendingPositions({});
  };

  return (
    <DashboardLayout>
      <AdminSalaHeader
        hasZones={zones.length > 0} isBusy={actions.isBusy}
        onOpenCreateZone={() => setZoneDialog({ open: true, mode: 'create', zone: null })}
        onOpenCreateTable={() => setTableDialog({ open: true, mode: 'create', table: null })}
      />
      {isLoading && <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>}
      {isError && <Alert severity="error">No se pudo cargar el plano de sala del restaurante.</Alert>}
      {!isLoading && !isError && (
        <Grid container spacing={3}>
          <Grid item xs={12} md={4}>
            <ZonesListCard zones={zones} isBusy={actions.isBusy} onEditZone={(zone) => setZoneDialog({ open: true, mode: 'edit', zone })} onRequestDeleteZone={setZoneToDelete} />
          </Grid>
          <Grid item xs={12} md={8}>
            <PendingPositionsBar pendingCount={Object.keys(pendingPositions).length} isBusy={actions.isBusy} onDiscard={() => setPendingPositions({})} onSave={handleConfirmSavePositions} />
            <FloorPlanCanvas2D
              zones={zones} activeZoneId={activeZoneId} selectedTableId={selectedTableId} editable pendingPositions={pendingPositions}
              onSelectZone={setSelectedZoneId} onSelectTable={(t) => setSelectedTableId(t.id)}
              onMoveTable={(id, x, y) => setPendingPositions((prev) => computeNextPendingPositions(prev, zones, id, x, y))}
            />
            {selectedTable && selectedTableCoords && (
              <SelectedTableCard table={selectedTable} displayCoords={selectedTableCoords} zoneName={selectedTableZoneName} isBusy={actions.isBusy} onEdit={() => setTableDialog({ open: true, mode: 'edit', table: selectedTable })} onToggleActive={actions.handleToggleTable} />
            )}
          </Grid>
        </Grid>
      )}
      <ZoneFormDialog open={zoneDialog.open} mode={zoneDialog.mode} initialZone={zoneDialog.zone} defaultOrder={zones.length + 1} isBusy={actions.isBusy} onClose={() => setZoneDialog((p) => ({ ...p, open: false }))} onSubmit={handleZoneSubmit} />
      <TableFormDialog open={tableDialog.open} mode={tableDialog.mode} zones={zones} defaultZoneId={activeZoneId} initialTable={tableDialog.table} isBusy={actions.isBusy} onClose={() => setTableDialog((p) => ({ ...p, open: false }))} onSubmit={handleTableSubmit} />
      <ConfirmDeleteZoneDialog open={Boolean(zoneToDelete)} zone={zoneToDelete} isBusy={actions.isBusy} onClose={() => setZoneToDelete(null)} onConfirm={actions.handleDeleteZone} />
    </DashboardLayout>
  );
}
