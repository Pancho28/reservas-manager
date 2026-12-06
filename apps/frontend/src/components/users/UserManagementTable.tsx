'use client';

import React from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Switch,
  Typography,
  Box,
  Avatar,
  CircularProgress,
  Tooltip,
  Button,
} from '@mui/material';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import RefreshIcon from '@mui/icons-material/Refresh';
import { IUserListItem, StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';

interface RoleBadgeConfig {
  label: string;
  color: 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'default';
}

const ROLE_BADGE_MAP: Record<string, RoleBadgeConfig> = {
  [StaffRoleEnum.RESTAURANT_ADMIN]: { label: 'ADMIN. RESTAURANTE', color: 'primary' },
  [StaffRoleEnum.HOSTESS]: { label: 'RECEPCIONISTA', color: 'info' },
  [StaffRoleEnum.WAITER]: { label: 'CAMARERO', color: 'secondary' },
  [StaffRoleEnum.CASHIER]: { label: 'CAJERO', color: 'success' },
  [SystemRoleEnum.SUPERADMIN]: { label: 'SUPERADMIN', color: 'warning' },
};

function renderRoleBadge(systemRole: SystemRoleEnum, staffRole?: StaffRoleEnum | null) {
  const config =
    (staffRole && ROLE_BADGE_MAP[staffRole]) ||
    (systemRole === SystemRoleEnum.SUPERADMIN ? ROLE_BADGE_MAP[SystemRoleEnum.SUPERADMIN] : null) || {
      label: 'COMENSAL',
      color: 'default' as const,
    };

  return (
    <Chip
      label={config.label}
      size="small"
      color={config.color}
      variant="outlined"
      sx={{ fontWeight: 700 }}
    />
  );
}

export interface UserManagementTableProps {
  users: IUserListItem[];
  isLoading: boolean;
  isSuperadmin: boolean;
  onToggleStatus: (userId: string, currentStatus: boolean) => void;
  isToggling?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

export function UserManagementTable({
  users,
  isLoading,
  isSuperadmin,
  onToggleStatus,
  isToggling,
  errorMessage,
  onRetry,
}: UserManagementTableProps) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 10 }}>
        <CircularProgress color="primary" />
      </Box>
    );
  }

  if (errorMessage) {
    return (
      <Paper
        sx={{
          p: 6,
          textAlign: 'center',
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'error.main',
          borderRadius: 3,
        }}
      >
        <ErrorOutlineIcon sx={{ fontSize: 48, color: 'error.main', mb: 1.5 }} />
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.5, color: 'text.primary' }}>
          Error al consultar el directorio
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2.5 }}>
          {errorMessage}
        </Typography>
        {onRetry && (
          <Button
            variant="outlined"
            color="primary"
            startIcon={<RefreshIcon />}
            onClick={onRetry}
            sx={{ fontWeight: 600 }}
          >
            Reintentar
          </Button>
        )}
      </Paper>
    );
  }

  if (users.length === 0) {
    return (
      <Paper
        sx={{
          p: 6,
          textAlign: 'center',
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: 3,
        }}
      >
        <PersonOutlineIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1.5 }} />
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.5 }}>
          No se encontraron usuarios
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {isSuperadmin
            ? 'No hay registros coincidentes con los filtros aplicados (se excluye tu cuenta para auditoría).'
            : 'Tu restaurante aún no cuenta con miembros de personal registrados.'}
        </Typography>
      </Paper>
    );
  }

  return (
    <TableContainer
      component={Paper}
      sx={{
        bgcolor: 'background.paper',
        backdropFilter: 'blur(12px)',
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        boxShadow: 4,
      }}
    >
      <Table sx={{ minWidth: 650 }}>
        <TableHead sx={{ bgcolor: 'action.hover' }}>
          <TableRow>
            <TableCell sx={{ color: 'text.secondary', fontWeight: 600, py: 1.8 }}>Usuario / Empleado</TableCell>
            <TableCell sx={{ color: 'text.secondary', fontWeight: 600, py: 1.8 }}>Teléfono</TableCell>
            <TableCell sx={{ color: 'text.secondary', fontWeight: 600, py: 1.8 }}>Rol</TableCell>
            {isSuperadmin && (
              <TableCell sx={{ color: 'text.secondary', fontWeight: 600, py: 1.8 }}>Restaurante Asignado</TableCell>
            )}
            <TableCell sx={{ color: 'text.secondary', fontWeight: 600, py: 1.8 }}>Estado</TableCell>
            <TableCell align="right" sx={{ color: 'text.secondary', fontWeight: 600, py: 1.8 }}>
              Activo / Inactivo
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {users.map((u) => (
            <TableRow
              key={u.id}
              hover
              sx={{
                '&:last-child td, &:last-child th': { border: 0 },
                borderColor: 'divider',
              }}
            >
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Avatar
                    sx={{
                      width: 38,
                      height: 38,
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      bgcolor: 'action.hover',
                      color: 'primary.main',
                      border: 1,
                      borderColor: 'primary.main',
                    }}
                  >
                    {u.fullName.charAt(0)}
                  </Avatar>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                      {u.fullName}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {u.email}
                    </Typography>
                  </Box>
                </Box>
              </TableCell>

              <TableCell>
                <Typography variant="body2" sx={{ color: u.phone ? 'text.primary' : 'text.disabled' }}>
                  {u.phone || 'No registrado'}
                </Typography>
              </TableCell>

              <TableCell>{renderRoleBadge(u.systemRole, u.staffRole)}</TableCell>

              {isSuperadmin && (
                <TableCell>
                  <Typography variant="body2" sx={{ color: u.restaurantName ? 'text.primary' : 'text.secondary' }}>
                    {u.restaurantName || (u.systemRole === SystemRoleEnum.CUSTOMER ? 'Comensal Global' : 'Sin asignar')}
                  </Typography>
                </TableCell>
              )}

              <TableCell>
                <Chip
                  label={u.isActive ? 'Activo' : 'Inactivo'}
                  size="small"
                  color={u.isActive ? 'success' : 'default'}
                  variant="outlined"
                  sx={{
                    height: 22,
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    borderColor: u.isActive ? 'success.main' : 'divider',
                  }}
                />
              </TableCell>

              <TableCell align="right">
                <Tooltip title={u.isActive ? 'Desactivar acceso' : 'Activar acceso'}>
                  <Switch
                    checked={u.isActive}
                    disabled={isToggling}
                    onChange={() => onToggleStatus(u.id, u.isActive)}
                    color="primary"
                    size="small"
                  />
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
