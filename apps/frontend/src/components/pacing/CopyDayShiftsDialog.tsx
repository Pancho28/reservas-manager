'use client';

import React, { useEffect, useState } from 'react';
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  Stack,
  Typography,
} from '@mui/material';
import { WEEK_DAYS_ORDERED } from '@/lib/pacing-schedule';

interface CopyDayShiftsDialogProps {
  open: boolean;
  sourceDay: { value: number; label: string } | null;
  onClose: () => void;
  onApply: (targetDays: number[]) => void;
}

const WEEKDAY_VALUES = [1, 2, 3, 4, 5];
const WEEKEND_VALUES = [6, 0];

function filterWithoutSource(days: number[], sourceValue?: number): number[] {
  return days.filter((day) => day !== sourceValue);
}

function CopyQuickPresets({
  sourceValue,
  onSelectPreset,
}: {
  sourceValue?: number;
  onSelectPreset: (days: number[]) => void;
}) {
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 2 }}>
      <Button size="small" variant="outlined" onClick={() => onSelectPreset(filterWithoutSource(WEEKDAY_VALUES, sourceValue))}>
        Lunes a Viernes
      </Button>
      <Button size="small" variant="outlined" onClick={() => onSelectPreset(filterWithoutSource(WEEKEND_VALUES, sourceValue))}>
        Fin de semana
      </Button>
      <Button size="small" variant="outlined" onClick={() => onSelectPreset(filterWithoutSource(WEEK_DAYS_ORDERED.map((d) => d.value), sourceValue))}>
        Toda la semana
      </Button>
    </Stack>
  );
}

export function CopyDayShiftsDialog({ open, sourceDay, onClose, onApply }: CopyDayShiftsDialogProps) {
  const [selectedDays, setSelectedDays] = useState<number[]>([]);

  useEffect(() => {
    if (open) setSelectedDays([]);
  }, [open, sourceDay]);

  const toggleDay = (dayValue: number) => {
    setSelectedDays((prev) =>
      prev.includes(dayValue) ? prev.filter((item) => item !== dayValue) : [...prev, dayValue]
    );
  };

  const handleConfirm = () => {
    onApply(selectedDays);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>
        Copiar horarios de {sourceDay?.label ?? 'día'}
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Los turnos existentes en los días seleccionados serán reemplazados.
        </Typography>
        <CopyQuickPresets sourceValue={sourceDay?.value} onSelectPreset={setSelectedDays} />
        <FormGroup>
          {WEEK_DAYS_ORDERED.filter((day) => day.value !== sourceDay?.value).map((day) => (
            <FormControlLabel
              key={day.value}
              control={
                <Checkbox
                  checked={selectedDays.includes(day.value)}
                  onChange={() => toggleDay(day.value)}
                />
              }
              label={day.label}
            />
          ))}
        </FormGroup>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" disabled={selectedDays.length === 0} onClick={handleConfirm}>
          Aplicar copia
        </Button>
      </DialogActions>
    </Dialog>
  );
}
