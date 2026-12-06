'use client';

import React, { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { createZoneSchema, IFloorPlanZone } from '@reservas/shared';
import { useSnackbar } from 'notistack';

type ZoneFieldErrors = {
  name?: string;
  displayOrder?: string;
};

interface ZoneFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialZone?: IFloorPlanZone | null;
  defaultOrder: number;
  isBusy: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; displayOrder: number }) => Promise<boolean>;
}

function ZoneFormFields({
  name,
  displayOrder,
  fieldErrors,
  onNameChange,
  onOrderChange,
}: {
  name: string;
  displayOrder: string;
  fieldErrors: ZoneFieldErrors;
  onNameChange: (value: string) => void;
  onOrderChange: (value: string) => void;
}) {
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <TextField
        label="Nombre de la zona"
        placeholder="Ej. Terraza"
        size="small"
        value={name}
        onChange={(e) => onNameChange(e.target.value)}
        error={Boolean(fieldErrors.name)}
        helperText={fieldErrors.name || 'Ej. Salón Principal, Terraza o Barra'}
        fullWidth
        autoFocus
      />
      <TextField
        label="Orden de visualización"
        type="number"
        size="small"
        inputProps={{ min: 0, step: 1, inputMode: 'numeric' }}
        value={displayOrder}
        onChange={(e) => onOrderChange(e.target.value)}
        error={Boolean(fieldErrors.displayOrder)}
        helperText={fieldErrors.displayOrder || 'Número entero para ordenar las pestañas'}
        fullWidth
      />
    </Stack>
  );
}

export function ZoneFormDialog({
  open,
  mode,
  initialZone,
  defaultOrder,
  isBusy,
  onClose,
  onSubmit,
}: ZoneFormDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const [name, setName] = useState('');
  const [displayOrder, setDisplayOrder] = useState(String(defaultOrder));
  const [fieldErrors, setFieldErrors] = useState<ZoneFieldErrors>({});

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    if (mode === 'edit' && initialZone) {
      setName(initialZone.name);
      setDisplayOrder(String(initialZone.displayOrder));
      return;
    }
    setName('');
    setDisplayOrder(String(defaultOrder));
  }, [open, mode, initialZone, defaultOrder]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = createZoneSchema.safeParse({ name, displayOrder });
    if (!parsed.success) {
      const nextErrors: ZoneFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if ((key === 'name' || key === 'displayOrder') && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      enqueueSnackbar(parsed.error.issues[0]?.message ?? 'Datos de zona inválidos', {
        variant: 'warning',
      });
      return;
    }
    setFieldErrors({});
    const saved = await onSubmit(parsed.data);
    if (saved) onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>
        {mode === 'edit' ? 'Editar Zona' : 'Crear Zona de Restaurante'}
      </DialogTitle>
      <form onSubmit={handleSubmit} noValidate>
        <DialogContent>
          <ZoneFormFields
            name={name}
            displayOrder={displayOrder}
            fieldErrors={fieldErrors}
            onNameChange={(val) => { setName(val); setFieldErrors((p) => ({ ...p, name: undefined })); }}
            onOrderChange={(val) => { setDisplayOrder(val); setFieldErrors((p) => ({ ...p, displayOrder: undefined })); }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={isBusy}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={isBusy}>Guardar Zona</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
