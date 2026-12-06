'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Stack,
  CircularProgress,
  Typography,
  Box,
} from '@mui/material';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import { useSnackbar } from 'notistack';
import {
  createCitySchema,
  CreateCityInput,
  ICity,
  ERROR_CODES,
  SLUG_ALREADY_EXISTS_MESSAGE,
} from '@reservas/shared';
import { useCreateCity, useUpdateCity } from '@/hooks/useRestaurants';
import { slugify } from '@/lib/string-utils';

interface CityFormDialogProps {
  open: boolean;
  onClose: () => void;
  cityToEdit?: ICity | null;
}

export function CityFormDialog({ open, onClose, cityToEdit }: CityFormDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const createCityMutation = useCreateCity();
  const updateCityMutation = useUpdateCity();

  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);

  const isEditing = Boolean(cityToEdit);
  const isSubmitting = Boolean(createCityMutation?.isPending || updateCityMutation?.isPending);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors },
  } = useForm<CreateCityInput>({
    resolver: zodResolver(createCitySchema),
    defaultValues: {
      name: '',
      slug: '',
      country: 'Venezuela',
      timezone: 'America/Caracas',
    },
  });

  const watchedSlug = watch('slug');

  useEffect(() => {
    if (!open) return;

    if (cityToEdit) {
      reset({
        name: cityToEdit.name,
        slug: cityToEdit.slug,
        country: cityToEdit.country,
        timezone: cityToEdit.timezone,
      });
      setIsSlugManuallyEdited(true);
      return;
    }

    reset({
      name: '',
      slug: '',
      country: 'Venezuela',
      timezone: 'America/Caracas',
    });
    setIsSlugManuallyEdited(false);
  }, [cityToEdit, reset, open]);

  const handleClose = () => {
    reset();
    setIsSlugManuallyEdited(false);
    onClose();
  };

  const handleFormError = (err: unknown) => {
    const errorObj = err as { code?: string; status?: number; message?: string };
    if (errorObj?.code === ERROR_CODES.SLUG_ALREADY_EXISTS || errorObj?.status === 409) {
      const msg = errorObj.message || SLUG_ALREADY_EXISTS_MESSAGE;
      setError('slug', { type: 'server', message: msg });
      enqueueSnackbar(msg, { variant: 'error' });
      return;
    }
    enqueueSnackbar(errorObj?.message || 'Error al guardar ciudad', { variant: 'error' });
  };

  const onSubmit = async (values: CreateCityInput) => {
    try {
      const payload: CreateCityInput = {
        ...values,
        slug: values.slug?.trim() || undefined,
      };

      if (isEditing && cityToEdit) {
        await updateCityMutation.mutateAsync({
          id: cityToEdit.id,
          data: payload,
        });
        enqueueSnackbar('Ciudad actualizada exitosamente', { variant: 'success' });
      } else {
        await createCityMutation.mutateAsync(payload);
        enqueueSnackbar('Ciudad creada exitosamente', { variant: 'success' });
      }
      handleClose();
    } catch (err: unknown) {
      handleFormError(err);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
        },
      }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              bgcolor: 'action.hover',
              color: 'primary.main',
              border: 1,
              borderColor: 'primary.main',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <LocationCityIcon />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {isEditing ? 'Editar Ciudad' : 'Registrar Nueva Ciudad'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Gestión del catálogo geográfico del SaaS
            </Typography>
          </Box>
        </Box>
      </DialogTitle>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogContent sx={{ pt: 2 }}>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              label="Nombre de la Ciudad"
              placeholder="Caracas"
              {...register('name', {
                onChange: (e) => {
                  if (!isSlugManuallyEdited) {
                    setValue('slug', slugify(e.target.value), { shouldValidate: true });
                  }
                },
              })}
              error={!!errors.name}
              helperText={errors.name?.message}
            />

            <TextField
              fullWidth
              label="URL"
              placeholder="caracas"
              value={watchedSlug ?? ''}
              InputLabelProps={{ shrink: Boolean(watchedSlug) }}
              {...register('slug', {
                onChange: (e) => {
                  setIsSlugManuallyEdited(Boolean(e.target.value.trim()));
                },
              })}
              error={!!errors.slug}
              helperText={
                errors.slug?.message || 'Identificador amigable para el enlace de la ciudad.'
              }
            />

            <TextField
              fullWidth
              label="País"
              placeholder="Venezuela"
              {...register('country')}
              error={!!errors.country}
              helperText={errors.country?.message}
            />

            <TextField
              fullWidth
              label="Zona Horaria (IANA)"
              placeholder="America/Caracas"
              {...register('timezone')}
              error={!!errors.timezone}
              helperText={
                errors.timezone?.message || 'Formato Región/Ciudad, ej. America/Caracas'
              }
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ p: 2.5, pt: 1 }}>
          <Button onClick={handleClose} color="inherit" disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={isSubmitting}
            sx={{ minWidth: 120 }}
          >
            {isSubmitting ? (
              <CircularProgress size={22} color="inherit" />
            ) : isEditing ? (
              'Guardar Cambios'
            ) : (
              'Crear Ciudad'
            )}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
