'use client';

import React, { useState } from 'react';
import {
  Box,
  Typography,
  Button,
  TextField,
  MenuItem,
  InputAdornment,
  Stack,
  Card,
  CardContent,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import { useSnackbar } from 'notistack';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { UserManagementTable } from '@/components/users/UserManagementTable';
import { UserFormDialog } from '@/components/users/UserFormDialog';
import { useAuth } from '@/context/AuthContext';
import { useUsers, useToggleUserStatus } from '@/hooks/useUsers';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';

export default function UsuariosPage() {
  const { isSuperadmin, activeRestaurantId, activeRestaurantName } = useAuth();
  const { enqueueSnackbar } = useSnackbar();

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const {
    data: users = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useUsers({
    restaurantId: isSuperadmin ? undefined : activeRestaurantId,
    role: roleFilter || undefined,
    search: searchTerm || undefined,
  });

  const toggleStatusMutation = useToggleUserStatus();

  const handleToggleStatus = async (userId: string, currentStatus: boolean) => {
    try {
      await toggleStatusMutation.mutateAsync({
        id: userId,
        isActive: !currentStatus,
      });
      if (!currentStatus) {
        enqueueSnackbar('Usuario activado exitosamente', { variant: 'success' });
      } else {
        enqueueSnackbar('Usuario desactivado exitosamente', { variant: 'success' });
      }
    } catch (err) {
      const msg = (err as Error)?.message || 'No se pudo cambiar el estado del usuario';
      enqueueSnackbar(msg, { variant: 'error' });
    }
  };

  const errorMessage = isError
    ? (error as Error)?.message || 'No se pudo cargar el directorio de usuarios'
    : null;

  return (
    <DashboardLayout>
      <Box sx={{ mb: 4 }}>
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', sm: 'center' },
            gap: 2,
            mb: 3,
          }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              {isSuperadmin ? 'Directorio Global de Usuarios' : 'Equipo de Sala'}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              {isSuperadmin
                ? 'Administración centralizada de comensales, administradores locales y personal de sala.'
                : `Gestión y control de personal asignado exclusivamente a ${activeRestaurantName || 'tu restaurante'}.`}
            </Typography>
          </Box>

          <Button
            variant="contained"
            color="primary"
            startIcon={<PersonAddAlt1Icon />}
            onClick={() => setIsDialogOpen(true)}
            sx={{ py: 1.2, px: 2.5, fontWeight: 600 }}
          >
            {isSuperadmin ? 'Nuevo Usuario' : 'Nuevo Miembro'}
          </Button>
        </Box>

        <Card
          sx={{
            mb: 3,
            bgcolor: 'background.paper',
            backdropFilter: 'blur(10px)',
            border: 1,
            borderColor: 'divider',
            borderRadius: 3,
          }}
        >
          <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems="center">
              <TextField
                fullWidth
                size="small"
                placeholder="Buscar por nombre, correo electrónico o teléfono..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
              />

              <TextField
                select
                size="small"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                sx={{ minWidth: 200 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <FilterAltIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  ),
                }}
              >
                <MenuItem value="">Todos los Roles</MenuItem>
                {isSuperadmin && (
                  <MenuItem value={StaffRoleEnum.RESTAURANT_ADMIN}>
                    Administrador de Restaurante
                  </MenuItem>
                )}
                <MenuItem value={StaffRoleEnum.HOSTESS}>Recepcionista</MenuItem>
                <MenuItem value={StaffRoleEnum.WAITER}>Camarero</MenuItem>
                <MenuItem value={StaffRoleEnum.CASHIER}>Cajero</MenuItem>
                {isSuperadmin && (
                  <MenuItem value={SystemRoleEnum.CUSTOMER}>Comensal</MenuItem>
                )}
              </TextField>
            </Stack>
          </CardContent>
        </Card>

        <UserManagementTable
          users={users}
          isLoading={isLoading}
          isSuperadmin={isSuperadmin}
          onToggleStatus={handleToggleStatus}
          isToggling={toggleStatusMutation.isPending}
          errorMessage={errorMessage}
          onRetry={() => refetch()}
        />

        <UserFormDialog
          open={isDialogOpen}
          onClose={() => setIsDialogOpen(false)}
          isSuperadmin={isSuperadmin}
          activeRestaurantId={activeRestaurantId}
        />
      </Box>
    </DashboardLayout>
  );
}
