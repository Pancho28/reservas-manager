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
  MenuItem,
  Stack,
  CircularProgress,
  Typography,
  Box,
} from '@mui/material';
import StorefrontIcon from '@mui/icons-material/Storefront';
import { useSnackbar } from 'notistack';
import {
  createRestaurantSchema,
  CreateRestaurantInput,
  IRestaurantListItem,
  ERROR_CODES,
  SLUG_ALREADY_EXISTS_MESSAGE,
} from '@reservas/shared';
import {
  useAdminCities,
  useCreateRestaurant,
  useUpdateRestaurant,
} from '@/hooks/useRestaurants';
import { slugify } from '@/lib/string-utils';

interface RestaurantFormDialogProps {
  open: boolean;
  onClose: () => void;
  restaurantToEdit?: IRestaurantListItem | null;
}

export function RestaurantFormDialog({
  open,
  onClose,
  restaurantToEdit,
}: RestaurantFormDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const { data: cities = [], isLoading: isLoadingCities } = useAdminCities();
  const createRestaurantMutation = useCreateRestaurant();
  const updateRestaurantMutation = useUpdateRestaurant();

  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);

  const isEditing = Boolean(restaurantToEdit);
  const isSubmitting = Boolean(
    createRestaurantMutation?.isPending || updateRestaurantMutation?.isPending,
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    setError,
    formState: { errors },
  } = useForm<CreateRestaurantInput>({
    resolver: zodResolver(createRestaurantSchema),
    defaultValues: {
      cityId: '',
      name: '',
      slug: '',
      description: '',
      address: '',
      bannerUrl: '',
      maxPaxPerSlot: 20,
    },
  });

  const selectedCityId = watch('cityId');
  const watchedSlug = watch('slug');

  useEffect(() => {
    if (!open) return;

    if (restaurantToEdit) {
      reset({
        cityId: restaurantToEdit.cityId,
        name: restaurantToEdit.name,
        slug: restaurantToEdit.slug,
        description: restaurantToEdit.description || '',
        address: restaurantToEdit.address,
        bannerUrl: restaurantToEdit.bannerUrl || '',
        maxPaxPerSlot: restaurantToEdit.maxPaxPerSlot || 20,
      });
      setIsSlugManuallyEdited(true);
      return;
    }

    reset({
      cityId: cities[0]?.id || '',
      name: '',
      slug: '',
      description: '',
      address: '',
      bannerUrl: '',
      maxPaxPerSlot: 20,
    });
    setIsSlugManuallyEdited(false);
  }, [restaurantToEdit, cities, reset, open]);

  // Si las ciudades cargan despues de abrir el modal, seleccionar la primera por defecto
  useEffect(() => {
    if (!open || restaurantToEdit || !cities.length) return;
    if (!selectedCityId) {
      setValue('cityId', cities[0].id, { shouldValidate: true });
    }
  }, [cities, open, restaurantToEdit, selectedCityId, setValue]);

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
    enqueueSnackbar(errorObj?.message || 'Error al guardar restaurante', {
      variant: 'error',
    });
  };

  const onSubmit = async (values: CreateRestaurantInput) => {
    try {
      const payload: CreateRestaurantInput = {
        ...values,
        slug: values.slug?.trim() || undefined,
        bannerUrl: values.bannerUrl?.trim() || undefined,
        description: values.description?.trim() || undefined,
      };

      if (isEditing && restaurantToEdit) {
        await updateRestaurantMutation.mutateAsync({
          id: restaurantToEdit.id,
          data: payload,
        });
        enqueueSnackbar('Restaurante actualizado exitosamente', { variant: 'success' });
      } else {
        await createRestaurantMutation.mutateAsync(payload);
        enqueueSnackbar('Restaurante registrado exitosamente', { variant: 'success' });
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
            <StorefrontIcon />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {isEditing ? 'Editar Restaurante' : 'Dar de Alta Restaurante'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Configuración y visibilidad en el Marketplace
            </Typography>
          </Box>
        </Box>
      </DialogTitle>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogContent sx={{ pt: 2 }}>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              select
              fullWidth
              label="Ciudad Perteneciente"
              value={selectedCityId || ''}
              onChange={(e) => setValue('cityId', e.target.value, { shouldValidate: true })}
              error={!!errors.cityId}
              helperText={errors.cityId?.message}
              disabled={isLoadingCities}
            >
              {cities.map((city) => (
                <MenuItem key={city.id} value={city.id}>
                  {city.name} ({city.country})
                </MenuItem>
              ))}
            </TextField>

            <TextField
              fullWidth
              label="Nombre del Restaurante"
              placeholder="Restaurante Magnífico Italiano"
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
              placeholder="restaurante-magnifico-italiano"
              value={watchedSlug ?? ''}
              InputLabelProps={{ shrink: Boolean(watchedSlug) }}
              {...register('slug', {
                onChange: (e) => {
                  setIsSlugManuallyEdited(Boolean(e.target.value.trim()));
                },
              })}
              error={!!errors.slug}
              helperText={
                errors.slug?.message || 'Identificador amigable para el enlace del restaurante.'
              }
            />

            <TextField
              fullWidth
              label="Dirección Física"
              placeholder="Av. Principal de Las Mercedes, Caracas"
              {...register('address')}
              error={!!errors.address}
              helperText={errors.address?.message}
            />

            <TextField
              fullWidth
              label="Descripción Gastronómica"
              placeholder="Cocina italiana artesanal..."
              multiline
              rows={2}
              {...register('description')}
              error={!!errors.description}
              helperText={errors.description?.message}
            />

            <TextField
              fullWidth
              type="number"
              label="Capacidad Máxima por Turno (Kitchen Pacing)"
              placeholder="20"
              inputProps={{ min: 1, max: 500, step: 1, inputMode: 'numeric' }}
              {...register('maxPaxPerSlot')}
              error={!!errors.maxPaxPerSlot}
              helperText={
                errors.maxPaxPerSlot?.message ||
                'Máximo de comensales que la cocina puede atender en simultáneo.'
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
              'Crear Restaurante'
            )}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
