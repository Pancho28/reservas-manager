'use client';

import React, { useEffect } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ImageNotSupportedIcon from '@mui/icons-material/ImageNotSupported';
import SaveIcon from '@mui/icons-material/Save';
import StorefrontIcon from '@mui/icons-material/Storefront';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useSnackbar } from 'notistack';
import {
  IRestaurantListItem,
  UpdateOwnRestaurantInput,
  updateOwnRestaurantSchema,
} from '@reservas/shared';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useMyRestaurant, useUpdateMyRestaurant } from '@/hooks/useRestaurants';

function getFormDefaults(restaurant: IRestaurantListItem): UpdateOwnRestaurantInput {
  return {
    address: restaurant.address || '',
    description: restaurant.description || '',
    bannerUrl: restaurant.bannerUrl || '',
    maxPaxPerSlot: restaurant.maxPaxPerSlot ?? 20,
  };
}

function BannerPreview({ bannerUrl }: { bannerUrl?: string }) {
  const normalizedUrl = bannerUrl?.trim() || '';
  const hasPreview = normalizedUrl.length > 0;

  return (
    <Box
      sx={{
        height: 180,
        borderRadius: 2,
        overflow: 'hidden',
        border: 1,
        borderColor: 'divider',
        bgcolor: 'action.hover',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {hasPreview ? (
        <Box
          component="img"
          src={normalizedUrl}
          alt="Vista previa del banner"
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Stack spacing={1} alignItems="center" sx={{ color: 'text.secondary', p: 2 }}>
          <ImageNotSupportedIcon />
          <Typography variant="body2">Sin imagen configurada</Typography>
        </Stack>
      )}
    </Box>
  );
}

function RestaurantSummaryCard({
  restaurant,
  previewBannerUrl,
}: {
  restaurant: IRestaurantListItem;
  previewBannerUrl?: string;
}) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" spacing={1} alignItems="center">
              <StorefrontIcon color="primary" />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {restaurant.name}
              </Typography>
            </Stack>
            <Chip
              size="small"
              color={restaurant.isActive ? 'success' : 'default'}
              label={restaurant.isActive ? 'Activo' : 'Inactivo'}
            />
          </Stack>

          <BannerPreview bannerUrl={previewBannerUrl} />

          <Stack spacing={1}>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Ciudad
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                {restaurant.cityName || 'Sin ciudad'}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Enlace público
              </Typography>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'primary.main' }}>
                {`/restaurantes/${restaurant.slug}`}
              </Typography>
            </Box>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

function MyRestaurantForm({ restaurant }: { restaurant: IRestaurantListItem }) {
  const { enqueueSnackbar } = useSnackbar();
  const updateMutation = useUpdateMyRestaurant();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<UpdateOwnRestaurantInput>({
    resolver: zodResolver(updateOwnRestaurantSchema),
    defaultValues: getFormDefaults(restaurant),
  });

  useEffect(() => {
    reset(getFormDefaults(restaurant));
  }, [restaurant, reset]);

  const previewBannerUrl = watch('bannerUrl');

  const onSubmit = async (values: UpdateOwnRestaurantInput) => {
    try {
      await updateMutation.mutateAsync({
        address: values.address?.trim(),
        description: values.description?.trim() || '',
        bannerUrl: values.bannerUrl?.trim() || '',
        maxPaxPerSlot: values.maxPaxPerSlot,
      });
      enqueueSnackbar('Perfil de tu restaurante actualizado correctamente', { variant: 'success' });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'No se pudo actualizar el perfil del local';
      enqueueSnackbar(message, { variant: 'error' });
    }
  };

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' },
        gap: 3,
        alignItems: 'start',
      }}
    >
      <RestaurantSummaryCard restaurant={restaurant} previewBannerUrl={previewBannerUrl} />

      <Card variant="outlined">
        <CardContent>
          <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={2.5}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Configuración editable del local
              </Typography>

              <TextField
                label="URL del Banner"
                type="url"
                fullWidth
                placeholder="https://ejemplo.com/portada.jpg"
                InputLabelProps={{ shrink: true }}
                error={Boolean(errors.bannerUrl)}
                helperText={
                  errors.bannerUrl?.message ||
                  'URL pública de la fotografía principal mostrada en el marketplace'
                }
                {...register('bannerUrl')}
              />

              <TextField
                label="Dirección"
                fullWidth
                InputLabelProps={{ shrink: true }}
                error={Boolean(errors.address)}
                helperText={errors.address?.message}
                {...register('address')}
              />

              <TextField
                label="Descripción"
                fullWidth
                multiline
                minRows={3}
                InputLabelProps={{ shrink: true }}
                error={Boolean(errors.description)}
                helperText={errors.description?.message}
                {...register('description')}
              />

              <TextField
                label="Aforo máximo por turno (personas)"
                type="number"
                fullWidth
                InputLabelProps={{ shrink: true }}
                inputProps={{ min: 1, max: 500, step: 1, inputMode: 'numeric' }}
                error={Boolean(errors.maxPaxPerSlot)}
                helperText={
                  errors.maxPaxPerSlot?.message ||
                  'Capacidad total configurable entre 1 y 500 comensales por bloque'
                }
                {...register('maxPaxPerSlot', { valueAsNumber: true })}
              />

              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  type="submit"
                  variant="contained"
                  startIcon={<SaveIcon />}
                  disabled={isSubmitting || updateMutation.isPending}
                >
                  Guardar Cambios
                </Button>
              </Box>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}

export default function MyRestaurantPage() {
  const { data: restaurant, isLoading, isError } = useMyRestaurant();

  return (
    <DashboardLayout>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
          Mi Restaurante
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Personaliza la portada, descripción, dirección y aforo operativo de tu local
        </Typography>
      </Box>

      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      )}

      {!isLoading && isError && (
        <Alert severity="error">
          No se pudo cargar la información de tu restaurante. Intenta recargar la página.
        </Alert>
      )}

      {!isLoading && !isError && restaurant && <MyRestaurantForm restaurant={restaurant} />}
    </DashboardLayout>
  );
}
