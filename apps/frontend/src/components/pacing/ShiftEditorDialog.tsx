'use client';

import React, { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import { OperatingHourItemInput, operatingHourItemSchema } from '@reservas/shared';
import { useSnackbar } from 'notistack';

const DURATION_OPTIONS = [
  { value: 30, label: '30 min' },
  { value: 60, label: '60 min' },
  { value: 90, label: '90 min (pacing 30m)' },
];

type ShiftFieldErrors = {
  shiftName?: string;
  openTime?: string;
  closeTime?: string;
};

interface ShiftEditorDialogProps {
  open: boolean;
  dayLabel: string;
  initialShift: OperatingHourItemInput | null;
  onClose: () => void;
  onSave: (shift: OperatingHourItemInput) => void;
}

function ShiftEditorFields({
  shiftName,
  openTime,
  closeTime,
  slotDurationMinutes,
  isClosed,
  fieldErrors,
  onNameChange,
  onOpenTimeChange,
  onCloseTimeChange,
  onDurationChange,
  onClosedChange,
}: {
  shiftName: string;
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
  isClosed: boolean;
  fieldErrors: ShiftFieldErrors;
  onNameChange: (val: string) => void;
  onOpenTimeChange: (val: string) => void;
  onCloseTimeChange: (val: string) => void;
  onDurationChange: (val: number) => void;
  onClosedChange: (val: boolean) => void;
}) {
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <TextField
        label="Nombre del turno"
        placeholder="Ej. Almuerzo"
        size="small"
        value={shiftName}
        onChange={(e) => onNameChange(e.target.value)}
        error={Boolean(fieldErrors.shiftName)}
        helperText={fieldErrors.shiftName || 'Ej. Almuerzo, Cena o Brunch'}
        fullWidth
        autoFocus
      />
      <Stack direction="row" spacing={1.5}>
        <TextField
          label="Apertura"
          type="time"
          size="small"
          InputLabelProps={{ shrink: true }}
          value={openTime}
          onChange={(e) => onOpenTimeChange(e.target.value)}
          error={Boolean(fieldErrors.openTime)}
          helperText={fieldErrors.openTime || 'Hora 24h (ej. 12:00)'}
          fullWidth
        />
        <TextField
          label="Cierre"
          type="time"
          size="small"
          InputLabelProps={{ shrink: true }}
          value={closeTime}
          onChange={(e) => onCloseTimeChange(e.target.value)}
          error={Boolean(fieldErrors.closeTime)}
          helperText={fieldErrors.closeTime || 'El cierre debe ser posterior a la apertura'}
          fullWidth
        />
      </Stack>
      <TextField select label="Bloque" size="small" value={slotDurationMinutes} onChange={(e) => onDurationChange(Number(e.target.value))} fullWidth>
        {DURATION_OPTIONS.map((opt) => <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>)}
      </TextField>
      <FormControlLabel control={<Switch checked={isClosed} onChange={(_, val) => onClosedChange(val)} />} label="Turno cerrado" />
    </Stack>
  );
}

export function ShiftEditorDialog({ open, dayLabel, initialShift, onClose, onSave }: ShiftEditorDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const [shiftName, setShiftName] = useState('');
  const [openTime, setOpenTime] = useState('12:00');
  const [closeTime, setCloseTime] = useState('15:00');
  const [slotDurationMinutes, setSlotDurationMinutes] = useState(30);
  const [isClosed, setIsClosed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<ShiftFieldErrors>({});

  useEffect(() => {
    if (!open || !initialShift) return;
    setFieldErrors({});
    setShiftName(initialShift.shiftName);
    setOpenTime(initialShift.openTime.slice(0, 5));
    setCloseTime(initialShift.closeTime.slice(0, 5));
    setSlotDurationMinutes(initialShift.slotDurationMinutes);
    setIsClosed(initialShift.isClosed);
  }, [open, initialShift]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!initialShift) return;
    const parsed = operatingHourItemSchema.safeParse({
      dayOfWeek: initialShift.dayOfWeek,
      shiftName,
      openTime,
      closeTime,
      slotDurationMinutes,
      isClosed,
    });
    if (!parsed.success) {
      const nextErrors: ShiftFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'closeTime');
        if (key === 'shiftName' || key === 'openTime' || key === 'closeTime') {
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      enqueueSnackbar(parsed.error.issues[0]?.message ?? 'Datos del turno inválidos', {
        variant: 'warning',
      });
      return;
    }
    onSave(parsed.data);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>Configurar Turno · {dayLabel}</DialogTitle>
      <form onSubmit={handleSubmit} noValidate>
        <DialogContent>
          <ShiftEditorFields
            shiftName={shiftName} openTime={openTime} closeTime={closeTime}
            slotDurationMinutes={slotDurationMinutes} isClosed={isClosed} fieldErrors={fieldErrors}
            onNameChange={(val) => { setShiftName(val); setFieldErrors((p) => ({ ...p, shiftName: undefined })); }}
            onOpenTimeChange={(val) => { setOpenTime(val); setFieldErrors((p) => ({ ...p, openTime: undefined, closeTime: undefined })); }}
            onCloseTimeChange={(val) => { setCloseTime(val); setFieldErrors((p) => ({ ...p, closeTime: undefined })); }}
            onDurationChange={setSlotDurationMinutes}
            onClosedChange={setIsClosed}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="contained">Guardar Turno</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
