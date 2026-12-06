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
import { createTableSchema, IFloorPlanTable, IFloorPlanZone } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { suggestNextTableIdentifier } from '@/lib/floor-plan-geometry';

const tableFieldsSchema = createTableSchema.pick({
  zoneId: true,
  identifier: true,
  capacity: true,
});

type TableFieldErrors = {
  zoneId?: string;
  identifier?: string;
  capacity?: string;
};

interface TableFormSubmitPayload {
  zoneId: string;
  identifier: string;
  capacity: number;
  isActive?: boolean;
}

interface TableFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  zones: IFloorPlanZone[];
  defaultZoneId: string;
  initialTable?: IFloorPlanTable | null;
  isBusy: boolean;
  onClose: () => void;
  onSubmit: (data: TableFormSubmitPayload) => Promise<boolean>;
}

function resolveSuggestedIdentifier(zones: IFloorPlanZone[], targetZoneId: string): string {
  const targetZone = zones.find((z) => z.id === targetZoneId) ?? zones[0];
  const allTables = zones.flatMap((z) => z.tables);
  return suggestNextTableIdentifier(targetZone?.name ?? '', targetZone?.tables ?? [], allTables);
}

function TableDialogFields({
  mode,
  zones,
  zoneId,
  identifier,
  capacity,
  isActive,
  fieldErrors,
  onZoneChange,
  onIdentifierChange,
  onCapacityChange,
  onActiveChange,
}: {
  mode: 'create' | 'edit';
  zones: IFloorPlanZone[];
  zoneId: string;
  identifier: string;
  capacity: string;
  isActive: boolean;
  fieldErrors: TableFieldErrors;
  onZoneChange: (value: string) => void;
  onIdentifierChange: (value: string) => void;
  onCapacityChange: (value: string) => void;
  onActiveChange: (value: boolean) => void;
}) {
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <TextField
        select
        label="Zona"
        size="small"
        value={zoneId}
        onChange={(e) => onZoneChange(e.target.value)}
        error={Boolean(fieldErrors.zoneId)}
        helperText={fieldErrors.zoneId}
        fullWidth
      >
        {zones.map((zone) => <MenuItem key={zone.id} value={zone.id}>{zone.name}</MenuItem>)}
      </TextField>
      <TextField
        label="Identificador de mesa"
        placeholder="Ej. T1"
        size="small"
        value={identifier}
        onChange={(e) => onIdentifierChange(e.target.value)}
        error={Boolean(fieldErrors.identifier)}
        helperText={fieldErrors.identifier || 'Código corto único en el restaurante (ej. T1, V2)'}
        fullWidth
        autoFocus
      />
      <TextField
        label="Capacidad"
        type="number"
        size="small"
        inputProps={{ min: 1, max: 30, step: 1, inputMode: 'numeric' }}
        value={capacity}
        onChange={(e) => onCapacityChange(e.target.value)}
        error={Boolean(fieldErrors.capacity)}
        helperText={fieldErrors.capacity || 'Solo números enteros (1 a 30)'}
        fullWidth
      />
      {mode === 'edit' && (
        <FormControlLabel
          control={<Switch checked={isActive} onChange={(_, checked) => onActiveChange(checked)} />}
          label="Mesa activa"
        />
      )}
    </Stack>
  );
}

export function TableFormDialog({
  open,
  mode,
  zones,
  defaultZoneId,
  initialTable,
  isBusy,
  onClose,
  onSubmit,
}: TableFormDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const [zoneId, setZoneId] = useState(defaultZoneId);
  const [identifier, setIdentifier] = useState('');
  const [capacity, setCapacity] = useState('4');
  const [isActive, setIsActive] = useState(true);
  const [isManuallyEdited, setIsManuallyEdited] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<TableFieldErrors>({});

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    if (mode === 'edit' && initialTable) {
      setZoneId(initialTable.zoneId);
      setIdentifier(initialTable.identifier);
      setCapacity(String(initialTable.capacity));
      setIsActive(initialTable.isActive);
      setIsManuallyEdited(true);
      return;
    }
    const targetZoneId = defaultZoneId || zones[0]?.id || '';
    setZoneId(targetZoneId);
    setIdentifier(resolveSuggestedIdentifier(zones, targetZoneId));
    setCapacity('4');
    setIsActive(true);
    setIsManuallyEdited(false);
  }, [open, mode, initialTable, defaultZoneId, zones]);

  const handleZoneChange = (nextZoneId: string) => {
    setZoneId(nextZoneId);
    setFieldErrors((p) => ({ ...p, zoneId: undefined }));
    if (mode === 'create' && !isManuallyEdited) {
      setIdentifier(resolveSuggestedIdentifier(zones, nextZoneId));
    }
  };

  const handleIdentifierChange = (nextVal: string) => {
    setIsManuallyEdited(true);
    setIdentifier(nextVal);
    setFieldErrors((p) => ({ ...p, identifier: undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = tableFieldsSchema.safeParse({ zoneId, identifier, capacity });
    if (!parsed.success) {
      const nextErrors: TableFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? '');
        if ((key === 'zoneId' || key === 'identifier' || key === 'capacity') && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      enqueueSnackbar(parsed.error.issues[0]?.message ?? 'Verifica los datos de la mesa', {
        variant: 'warning',
      });
      return;
    }
    setFieldErrors({});
    const payload = mode === 'edit' ? { ...parsed.data, isActive } : parsed.data;
    const saved = await onSubmit(payload);
    if (saved) onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>{mode === 'edit' ? 'Editar Mesa' : 'Nueva Mesa en Plano 2D'}</DialogTitle>
      <form onSubmit={handleSubmit} noValidate>
        <DialogContent>
          <TableDialogFields
            mode={mode} zones={zones} zoneId={zoneId} identifier={identifier}
            capacity={capacity} isActive={isActive} fieldErrors={fieldErrors}
            onZoneChange={handleZoneChange} onIdentifierChange={handleIdentifierChange}
            onCapacityChange={(val) => { setCapacity(val); setFieldErrors((p) => ({ ...p, capacity: undefined })); }}
            onActiveChange={setIsActive}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={isBusy}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={isBusy || zones.length === 0}>Guardar Mesa</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
