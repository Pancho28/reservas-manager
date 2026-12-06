'use client';

import React from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { IFloorPlanZone } from '@reservas/shared';

interface ConfirmDeleteZoneDialogProps {
  open: boolean;
  zone: IFloorPlanZone | null;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: (zoneId: string) => Promise<boolean>;
}

export function ConfirmDeleteZoneDialog({
  open,
  zone,
  isBusy,
  onClose,
  onConfirm,
}: ConfirmDeleteZoneDialogProps) {
  const handleConfirm = async () => {
    if (!zone) return;
    const deleted = await onConfirm(zone.id);
    if (deleted) onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>Eliminar Zona</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          ¿Seguro que deseas eliminar la zona «{zone?.name ?? ''}»? Esta acción no se puede deshacer.
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={isBusy}>Cancelar</Button>
        <Button variant="contained" color="error" disabled={isBusy} onClick={handleConfirm}>
          Eliminar Zona
        </Button>
      </DialogActions>
    </Dialog>
  );
}
