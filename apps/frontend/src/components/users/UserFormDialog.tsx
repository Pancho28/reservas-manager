'use client';

import React from 'react';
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
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import { useSnackbar } from 'notistack';
import {
  StaffRoleEnum,
  SystemRoleEnum,
  createStaffSchema,
  createAdminUserSchema,
  CreateStaffInput,
  CreateAdminUserInput,
} from '@reservas/shared';
import { useCreateStaff, useCreateAdminUser } from '@/hooks/useUsers';
import { useRestaurants } from '@/hooks/useRestaurants';
import {
  isEmailAlreadyExistsError,
  resolveEmailAlreadyExistsMessage,
} from '@/lib/api-error';

interface UserFormDialogProps {
  open: boolean;
  onClose: () => void;
  isSuperadmin: boolean;
  activeRestaurantId?: string;
}

export function UserFormDialog({
  open,
  onClose,
  isSuperadmin,
  activeRestaurantId,
}: UserFormDialogProps) {
  const { enqueueSnackbar } = useSnackbar();

  const createStaffMutation = useCreateStaff();
  const createAdminUserMutation = useCreateAdminUser();
  const { data: restaurants = [], isLoading: isLoadingRestaurants } = useRestaurants();

  // Superadmin form
  const adminForm = useForm<CreateAdminUserInput>({
    resolver: zodResolver(createAdminUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      targetRole: StaffRoleEnum.RESTAURANT_ADMIN,
      restaurantId: activeRestaurantId || '',
      tempPassword: '',
    },
  });

  // Auto-seleccionar primer restaurante disponible si no hay uno activo
  React.useEffect(() => {
    if (open && isSuperadmin && !adminForm.getValues('restaurantId') && restaurants.length > 0) {
      adminForm.setValue('restaurantId', restaurants[0].id, { shouldValidate: true });
    }
  }, [open, isSuperadmin, restaurants, adminForm]);

  // Restaurant Admin form
  const staffForm = useForm<CreateStaffInput>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      staffRole: StaffRoleEnum.HOSTESS,
      tempPassword: '',
    },
  });

  const selectedTargetRole = adminForm.watch('targetRole');
  const isCustomerRole = selectedTargetRole === SystemRoleEnum.CUSTOMER;

  const handleClose = () => {
    adminForm.reset();
    staffForm.reset();
    onClose();
  };

  const handleCreationError = (err: unknown) => {
    if (isEmailAlreadyExistsError(err)) {
      const duplicateMessage = resolveEmailAlreadyExistsMessage(err);
      if (isSuperadmin) {
        adminForm.setError('email', { type: 'server', message: duplicateMessage });
      } else {
        staffForm.setError('email', { type: 'server', message: duplicateMessage });
      }
      enqueueSnackbar(duplicateMessage, { variant: 'error' });
      return;
    }

    const error = err as Error;
    console.error('[UserFormDialog] Error detallado de creación:', error.message);
    const isClient = selectedTargetRole === SystemRoleEnum.CUSTOMER;
    const friendlyMsg = isClient
      ? 'No se pudo crear el cliente. Por favor verifique los datos ingresados e intente nuevamente.'
      : 'No se pudo crear el usuario. Por favor verifique los datos ingresados e intente nuevamente.';
    enqueueSnackbar(friendlyMsg, { variant: 'error' });
  };

  const onSubmit = async () => {
    try {
      if (isSuperadmin) {
        await adminForm.handleSubmit(async (data) => {
          await createAdminUserMutation.mutateAsync(data);
          enqueueSnackbar('Usuario creado exitosamente con credenciales sincronizadas', {
            variant: 'success',
          });
          handleClose();
        })();
        return;
      }

      await staffForm.handleSubmit(async (data) => {
        await createStaffMutation.mutateAsync(data);
        enqueueSnackbar('Miembro del personal registrado exitosamente', {
          variant: 'success',
        });
        handleClose();
      })();
    } catch (err) {
      handleCreationError(err);
    }
  };

  const isSubmitting = createStaffMutation.isPending || createAdminUserMutation.isPending;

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
            <PersonAddAlt1Icon />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              {isSuperadmin ? 'Crear Usuario o Administrador' : 'Registrar Nuevo Empleado'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {isSuperadmin
                ? 'Alta centralizada con sincronización de credenciales en Gateway'
                : 'Se asignará automáticamente al equipo de tu restaurante'}
            </Typography>
          </Box>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ pt: 2 }}>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          {/* Selector de Rol */}
          {isSuperadmin ? (
            <TextField
              select
              fullWidth
              label="Rol a Asignar"
              value={selectedTargetRole}
              onChange={(e) =>
                adminForm.setValue('targetRole', e.target.value as CreateAdminUserInput['targetRole'])
              }
              error={!!adminForm.formState.errors.targetRole}
              helperText={adminForm.formState.errors.targetRole?.message}
            >
              <MenuItem value={StaffRoleEnum.RESTAURANT_ADMIN}>
                Administrador de Restaurante
              </MenuItem>
              <MenuItem value={StaffRoleEnum.HOSTESS}>Recepcionista</MenuItem>
              <MenuItem value={StaffRoleEnum.WAITER}>Camarero</MenuItem>
              <MenuItem value={StaffRoleEnum.CASHIER}>Cajero</MenuItem>
              <MenuItem value={SystemRoleEnum.CUSTOMER}>Comensal</MenuItem>
            </TextField>
          ) : (
            <TextField
              select
              fullWidth
              label="Rol de Personal de Sala"
              value={staffForm.watch('staffRole')}
              onChange={(e) =>
                staffForm.setValue('staffRole', e.target.value as CreateStaffInput['staffRole'])
              }
              error={!!staffForm.formState.errors.staffRole}
              helperText={staffForm.formState.errors.staffRole?.message}
            >
              <MenuItem value={StaffRoleEnum.HOSTESS}>Recepcionista</MenuItem>
              <MenuItem value={StaffRoleEnum.WAITER}>Camarero</MenuItem>
              <MenuItem value={StaffRoleEnum.CASHIER}>Cajero</MenuItem>
            </TextField>
          )}

          {/* Restaurante Asignado (Solo Superadmin si el rol no es comensal) */}
          {isSuperadmin && !isCustomerRole && (
            <TextField
              select
              fullWidth
              label="Restaurante Asignado"
              value={adminForm.watch('restaurantId') || ''}
              onChange={(e) =>
                adminForm.setValue('restaurantId', e.target.value, { shouldValidate: true })
              }
              error={!!adminForm.formState.errors.restaurantId}
              helperText={
                adminForm.formState.errors.restaurantId?.message ||
                'Seleccione el local donde laborará este usuario'
              }
              disabled={isLoadingRestaurants}
            >
              {isLoadingRestaurants ? (
                <MenuItem disabled value="">
                  <em>Cargando restaurantes...</em>
                </MenuItem>
              ) : restaurants.length === 0 ? (
                <MenuItem disabled value="">
                  <em>No hay restaurantes disponibles</em>
                </MenuItem>
              ) : (
                restaurants.map((restaurant) => (
                  <MenuItem key={restaurant.id} value={restaurant.id}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {restaurant.name}
                      </Typography>
                      {restaurant.address && (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {restaurant.address} {restaurant.cityName ? `• ${restaurant.cityName}` : ''}
                        </Typography>
                      )}
                    </Box>
                  </MenuItem>
                ))
              )}
            </TextField>
          )}

          {/* Nombre Completo */}
          <TextField
            fullWidth
            label="Nombre Completo"
            placeholder="Sofía Martínez"
            {...(isSuperadmin ? adminForm.register('fullName') : staffForm.register('fullName'))}
            error={
              isSuperadmin
                ? !!adminForm.formState.errors.fullName
                : !!staffForm.formState.errors.fullName
            }
            helperText={
              isSuperadmin
                ? adminForm.formState.errors.fullName?.message
                : staffForm.formState.errors.fullName?.message
            }
          />

          {/* Correo Electrónico */}
          <TextField
            fullWidth
            type="email"
            label="Correo Electrónico"
            placeholder="sofia@trattoria.com"
            {...(isSuperadmin ? adminForm.register('email') : staffForm.register('email'))}
            error={
              isSuperadmin
                ? !!adminForm.formState.errors.email
                : !!staffForm.formState.errors.email
            }
            helperText={
              isSuperadmin
                ? adminForm.formState.errors.email?.message
                : staffForm.formState.errors.email?.message
            }
          />

          {/* Teléfono */}
          <TextField
            fullWidth
            type="tel"
            label="Teléfono de Contacto"
            placeholder="+58 412 9876543"
            inputProps={{ inputMode: 'tel', maxLength: 30 }}
            {...(isSuperadmin ? adminForm.register('phone') : staffForm.register('phone'))}
            error={
              isSuperadmin
                ? !!adminForm.formState.errors.phone
                : !!staffForm.formState.errors.phone
            }
            helperText={
              (isSuperadmin
                ? adminForm.formState.errors.phone?.message
                : staffForm.formState.errors.phone?.message) ||
              'Solo números y prefijo internacional, ej. +58 412 9876543'
            }
          />

          {/* Contraseña Temporal */}
          <TextField
            fullWidth
            type="password"
            label="Contraseña Temporal"
            placeholder="••••••••••••"
            {...(isSuperadmin
              ? adminForm.register('tempPassword')
              : staffForm.register('tempPassword'))}
            error={
              isSuperadmin
                ? !!adminForm.formState.errors.tempPassword
                : !!staffForm.formState.errors.tempPassword
            }
            helperText={
              (isSuperadmin
                ? adminForm.formState.errors.tempPassword?.message
                : staffForm.formState.errors.tempPassword?.message) ||
              'Mínimo 8 caracteres, combinando letras y números. El usuario podrá cambiarla tras su primer ingreso.'
            }
          />
        </Stack>
      </DialogContent>

      <DialogActions sx={{ p: 2.5, pt: 1 }}>
        <Button onClick={handleClose} color="inherit" disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button
          onClick={onSubmit}
          variant="contained"
          color="primary"
          disabled={isSubmitting}
          sx={{ minWidth: 120 }}
        >
          {isSubmitting ? <CircularProgress size={22} color="inherit" /> : 'Crear Usuario'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
