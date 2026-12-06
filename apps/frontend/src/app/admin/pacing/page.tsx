'use client';

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  IconButton,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import SaveIcon from '@mui/icons-material/Save';
import SpeedIcon from '@mui/icons-material/Speed';
import { useSnackbar } from 'notistack';
import {
  IOperatingHoursConfigResponse,
  OperatingHourItemInput,
  upsertOperatingHoursSchema,
} from '@reservas/shared';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { CopyDayShiftsDialog } from '@/components/pacing/CopyDayShiftsDialog';
import { ShiftEditorDialog } from '@/components/pacing/ShiftEditorDialog';
import { useMyOperatingHours, useUpdateMyOperatingHours } from '@/hooks/usePacing';
import {
  buildSuggestedShiftForDay,
  copyDayShiftsToTargetDays,
  groupShiftsByWeekDay,
  IDayScheduleSummary,
  toggleDayClosedState,
} from '@/lib/pacing-schedule';
import { extractErrorMessage } from '@/lib/reservation-status';

interface EditingShiftTarget {
  index: number | null;
  dayLabel: string;
  shift: OperatingHourItemInput;
}

function mapConfigToShifts(config: IOperatingHoursConfigResponse): OperatingHourItemInput[] {
  return config.operatingHours.map((item) => ({
    dayOfWeek: item.dayOfWeek,
    shiftName: item.shiftName,
    openTime: item.openTime,
    closeTime: item.closeTime,
    slotDurationMinutes: item.slotDurationMinutes,
    isClosed: item.isClosed,
  }));
}

function PacingCapacityBar({
  maxPaxInput,
  maxPaxError,
  hasUnsavedChanges,
  isSaving,
  onMaxPaxChange,
  onSaveAll,
}: {
  maxPaxInput: string;
  maxPaxError: string | null;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onMaxPaxChange: (value: string) => void;
  onSaveAll: () => void;
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between">
          <Stack direction="row" spacing={1.5} alignItems="center">
            <SpeedIcon color="primary" />
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Capacidad de Cocina por Ventana (30 min)</Typography>
              <Typography variant="body2" color="text.secondary">Define el límite de comensales por bloque horario</Typography>
            </Box>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
            {hasUnsavedChanges && <Chip label="Cambios sin guardar" color="warning" size="small" variant="outlined" sx={{ mt: { sm: 1 } }} />}
            <TextField
              label="Aforo máximo por bloque"
              type="number"
              size="small"
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: 1, max: 500, step: 1, inputMode: 'numeric' }}
              value={maxPaxInput}
              onChange={(e) => onMaxPaxChange(e.target.value)}
              error={Boolean(maxPaxError)}
              helperText={maxPaxError || 'Solo números (1 a 500)'}
              sx={{ width: { xs: '100%', sm: 220 } }}
            />
            <Button variant="contained" startIcon={<SaveIcon />} disabled={isSaving} onClick={onSaveAll} sx={{ minHeight: 40 }}>
              Guardar Turnos y Pacing
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

function ShiftPillItem({
  entry,
  onEdit,
  onDelete,
}: {
  entry: { index: number; shift: OperatingHourItemInput };
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { shift } = entry;
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 1.25, py: 0.75, borderRadius: 1.5, bgcolor: 'background.default', border: 1, borderColor: 'divider' }}>
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>{shift.shiftName}</Typography>
          {shift.isClosed && <Chip label="Pausado" size="small" variant="outlined" />}
        </Stack>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.25 }}>
          <Typography variant="caption" color="text.secondary">
            {shift.openTime.slice(0, 5)} - {shift.closeTime.slice(0, 5)}
          </Typography>
          <Chip label={`${shift.slotDurationMinutes} min`} size="small" variant="outlined" />
        </Stack>
      </Box>
      <Stack direction="row" spacing={0.25}>
        <IconButton size="small" aria-label={`Editar turno ${shift.shiftName}`} onClick={onEdit}><EditOutlinedIcon fontSize="small" /></IconButton>
        <IconButton size="small" aria-label={`Eliminar turno ${shift.shiftName}`} color="error" onClick={onDelete}><DeleteOutlineIcon fontSize="small" /></IconButton>
      </Stack>
    </Stack>
  );
}

function DayScheduleCard({
  day,
  onToggleDay,
  onAddShift,
  onEditShift,
  onDeleteShift,
  onOpenCopy,
}: {
  day: IDayScheduleSummary;
  onToggleDay: (dayOfWeek: number, makeOpen: boolean) => void;
  onAddShift: (day: IDayScheduleSummary) => void;
  onEditShift: (dayLabel: string, index: number, shift: OperatingHourItemInput) => void;
  onDeleteShift: (index: number) => void;
  onOpenCopy: (day: IDayScheduleSummary) => void;
}) {
  const statusLabel = day.isDayOpen ? `Abierto · ${day.activeCount} ${day.activeCount === 1 ? 'turno' : 'turnos'}` : 'Cerrado';
  return (
    <Card variant="outlined" data-testid={`day-card-${day.dayOfWeek}`} sx={{ height: '100%', display: 'flex', flexDirection: 'column', borderRadius: 2 }}>
      <CardContent sx={{ flexGrow: 1 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{day.label}</Typography>
            <Chip label={statusLabel} size="small" color={day.isDayOpen ? 'success' : 'default'} variant={day.isDayOpen ? 'filled' : 'outlined'} />
          </Box>
          <Switch checked={day.isDayOpen} onChange={(_, checked) => onToggleDay(day.dayOfWeek, checked)} inputProps={{ 'aria-label': `Alternar estado de ${day.label}` }} />
        </Stack>
        <Divider sx={{ mb: 1.5 }} />
        {day.shifts.length === 0 ? (
          <Typography variant="body2" color="text.secondary">Sin turnos configurados para este día.</Typography>
        ) : (
          <Stack spacing={1}>
            {day.shifts.map((entry) => (
              <ShiftPillItem key={`${day.dayOfWeek}-${entry.index}`} entry={entry} onEdit={() => onEditShift(day.label, entry.index, entry.shift)} onDelete={() => onDeleteShift(entry.index)} />
            ))}
          </Stack>
        )}
      </CardContent>
      <CardActions sx={{ px: 2, pb: 1.5, justifyContent: 'space-between' }}>
        <Button size="small" startIcon={<AddIcon />} onClick={() => onAddShift(day)}>Agregar turno</Button>
        <Button size="small" color="inherit" startIcon={<ContentCopyIcon />} disabled={day.shifts.length === 0} onClick={() => onOpenCopy(day)}>Copiar horarios</Button>
      </CardActions>
    </Card>
  );
}

function applySavedShiftUpdate(
  shifts: OperatingHourItemInput[],
  editingIndex: number | null | undefined,
  savedShift: OperatingHourItemInput
): OperatingHourItemInput[] {
  if (editingIndex === null || editingIndex === undefined) {
    return [...shifts, savedShift];
  }
  return shifts.map((item, idx) => (idx === editingIndex ? savedShift : item));
}

function usePacingScheduleState(config: IOperatingHoursConfigResponse) {
  const { enqueueSnackbar } = useSnackbar();
  const updateMutation = useUpdateMyOperatingHours();
  const [maxPaxInput, setMaxPaxInput] = useState(String(config.maxPaxPerSlot));
  const [shifts, setShifts] = useState<OperatingHourItemInput[]>(() => mapConfigToShifts(config));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [maxPaxError, setMaxPaxError] = useState<string | null>(null);
  const [editingTarget, setEditingTarget] = useState<EditingShiftTarget | null>(null);
  const [copySourceDay, setCopySourceDay] = useState<{ value: number; label: string } | null>(null);

  useEffect(() => {
    setMaxPaxInput(String(config.maxPaxPerSlot));
    setShifts(mapConfigToShifts(config));
    setHasUnsavedChanges(false);
    setMaxPaxError(null);
  }, [config]);

  const markDirty = (updater: (prev: OperatingHourItemInput[]) => OperatingHourItemInput[]) => {
    setShifts(updater);
    setHasUnsavedChanges(true);
    setMaxPaxError(null);
  };

  const handleSaveShiftModal = (savedShift: OperatingHourItemInput) => {
    markDirty((prev) => applySavedShiftUpdate(prev, editingTarget?.index, savedShift));
  };

  const handleSaveAll = async () => {
    const parsed = upsertOperatingHoursSchema.safeParse({ maxPaxPerSlot: Number(maxPaxInput), shifts });
    if (!parsed.success) {
      const paxIssue = parsed.error.issues.find((i) => i.path[0] === 'maxPaxPerSlot');
      setMaxPaxError(paxIssue ? paxIssue.message : null);
      enqueueSnackbar(parsed.error.issues[0]?.message ?? 'Verifica los horarios configurados', {
        variant: 'warning',
      });
      return;
    }
    setMaxPaxError(null);
    try {
      await updateMutation.mutateAsync(parsed.data);
      setHasUnsavedChanges(false);
      enqueueSnackbar('Horarios y configuración de pacing actualizados', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(extractErrorMessage(error, 'No se pudo guardar la configuración'), { variant: 'error' });
    }
  };

  return {
    maxPaxInput, hasUnsavedChanges, maxPaxError, isSaving: updateMutation.isPending,
    editingTarget, copySourceDay, dayCards: groupShiftsByWeekDay(shifts),
    setEditingTarget, setCopySourceDay, handleSaveShiftModal, handleSaveAll,
    onMaxPaxChange: (val: string) => { setMaxPaxInput(val); setHasUnsavedChanges(true); setMaxPaxError(null); },
    onToggleDay: (day: number, open: boolean) => markDirty((prev) => toggleDayClosedState(prev, day, open)),
    onDeleteShift: (idx: number) => markDirty((prev) => prev.filter((_, i) => i !== idx)),
    onApplyCopy: (targets: number[]) => {
      if (!copySourceDay) return;
      markDirty((prev) => copyDayShiftsToTargetDays(prev, copySourceDay.value, targets));
      enqueueSnackbar('Horarios copiados. Recuerda guardar los cambios.', { variant: 'success' });
    },
  };
}

function PacingScheduleBoard({ config }: { config: IOperatingHoursConfigResponse }) {
  const state = usePacingScheduleState(config);
  const openAddDialog = (day: IDayScheduleSummary) =>
    state.setEditingTarget({ index: null, dayLabel: day.label, shift: buildSuggestedShiftForDay(day.dayOfWeek, day.shifts.map((s) => s.shift)) });

  return (
    <Stack spacing={3}>
      <PacingCapacityBar
        maxPaxInput={state.maxPaxInput}
        maxPaxError={state.maxPaxError}
        hasUnsavedChanges={state.hasUnsavedChanges}
        isSaving={state.isSaving}
        onMaxPaxChange={state.onMaxPaxChange}
        onSaveAll={state.handleSaveAll}
      />
      <Grid container spacing={2}>
        {state.dayCards.map((day) => (
          <Grid item xs={12} sm={6} lg={4} key={day.dayOfWeek}>
            <DayScheduleCard
              day={day} onToggleDay={state.onToggleDay} onAddShift={openAddDialog}
              onEditShift={(dayLabel, index, shift) => state.setEditingTarget({ index, dayLabel, shift })}
              onDeleteShift={state.onDeleteShift} onOpenCopy={(d) => state.setCopySourceDay({ value: d.dayOfWeek, label: d.label })}
            />
          </Grid>
        ))}
      </Grid>
      <ShiftEditorDialog open={Boolean(state.editingTarget)} dayLabel={state.editingTarget?.dayLabel ?? ''} initialShift={state.editingTarget?.shift ?? null} onClose={() => state.setEditingTarget(null)} onSave={state.handleSaveShiftModal} />
      <CopyDayShiftsDialog open={Boolean(state.copySourceDay)} sourceDay={state.copySourceDay} onClose={() => state.setCopySourceDay(null)} onApply={state.onApplyCopy} />
    </Stack>
  );
}

export default function AdminPacingPage() {
  const { data: config, isLoading, isError } = useMyOperatingHours();

  return (
    <DashboardLayout>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>Turnos &amp; Pacing de Cocina</Typography>
        <Typography variant="body2" color="text.secondary">
          Configura visualmente los días de atención, turnos operativos y capacidad por bloque horario
        </Typography>
      </Box>
      {isLoading && <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>}
      {!isLoading && isError && <Alert severity="error">No se pudo cargar la configuración de horarios del restaurante.</Alert>}
      {!isLoading && !isError && config && <PacingScheduleBoard config={config} />}
    </DashboardLayout>
  );
}
