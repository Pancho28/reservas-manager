'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Chip,
  Avatar,
  Divider,
  Container,
  Stack,
  useTheme,
  useMediaQuery,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import StorefrontIcon from '@mui/icons-material/Storefront';
import InsightsIcon from '@mui/icons-material/Insights';
import TableBarIcon from '@mui/icons-material/TableBar';
import SpeedIcon from '@mui/icons-material/Speed';
import BookOnlineIcon from '@mui/icons-material/BookOnline';
import GridViewIcon from '@mui/icons-material/GridView';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import LogoutIcon from '@mui/icons-material/Logout';
import StoreIcon from '@mui/icons-material/Store';
import { useAuth } from '@/context/AuthContext';
import { getRoleLabel } from '@/lib/role-utils';
import { ThemeToggle } from '@/components/common/ThemeToggle';

const DRAWER_WIDTH = 260;

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const {
    user,
    isSuperadmin,
    isRestaurantAdmin,
    isFloorStaff,
    activeRestaurantName,
    logout,
  } = useAuth();

  const activeStaffRole =
    user?.staffAssignments?.find((a) => a.isActive)?.staffRole ||
    user?.staffAssignments?.[0]?.staffRole;

  const handleDrawerToggle = () => {
    setMobileOpen((prev) => !prev);
  };

  const menuItems = React.useMemo(() => {
    if (isSuperadmin) {
      return [
        { label: 'Gestión de Usuarios', href: '/admin/usuarios', icon: <PeopleAltIcon /> },
        { label: 'Restaurantes & Ciudades', href: '/admin/restaurantes', icon: <StorefrontIcon /> },
        { label: 'Métricas Globales', href: '/admin/metricas', icon: <InsightsIcon /> },
      ];
    }

    if (isRestaurantAdmin) {
      return [
        { label: 'Equipo del Local', href: '/admin/usuarios', icon: <PeopleAltIcon /> },
        { label: 'Mi Restaurante', href: '/admin/mi-restaurante', icon: <StorefrontIcon /> },
        { label: 'Plano de Sala 2D', href: '/admin/sala', icon: <TableBarIcon /> },
        { label: 'Turnos & Pacing', href: '/admin/pacing', icon: <SpeedIcon /> },
        { label: 'Libro de Reservas', href: '/admin/reservas', icon: <BookOnlineIcon /> },
      ];
    }

    if (isFloorStaff) {
      return [
        { label: 'Plano de Sala 2D', href: '/hostess/sala', icon: <GridViewIcon /> },
        { label: 'Reservas del Turno', href: '/admin/reservas', icon: <BookOnlineIcon /> },
      ];
    }

    return [
      { label: 'Marketplace', href: '/', icon: <StorefrontIcon /> },
      { label: 'Mis Reservas', href: '/mis-reservas', icon: <BookmarkBorderIcon /> },
    ];
  }, [isSuperadmin, isRestaurantAdmin, isFloorStaff]);

  const drawerContent = (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'background.paper',
        borderRight: 1,
        borderColor: 'divider',
      }}
    >
      <Box
        component={Link}
        href="/"
        sx={{
          p: 2.5,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          textDecoration: 'none',
          color: 'inherit',
        }}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 2,
            bgcolor: 'action.hover',
            color: 'primary.main',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: 1,
            borderColor: 'primary.main',
          }}
        >
          <RestaurantMenuIcon />
        </Box>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            ReservasManager
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}
          >
            <StoreIcon sx={{ fontSize: 13 }} />
            {isSuperadmin ? 'SaaS Global' : activeRestaurantName || 'Portal Gastronómico'}
          </Typography>
        </Box>
      </Box>

      <Divider sx={{ borderColor: 'divider' }} />

      <List sx={{ px: 1.5, py: 2, flex: 1 }}>
        {menuItems.map((item) => {
          const currentPath = pathname ?? '';
          const isSelected = currentPath === item.href || currentPath.startsWith(item.href + '/');
          return (
            <ListItem key={item.href} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                component={Link}
                href={item.href}
                selected={isSelected}
                onClick={() => isMobile && setMobileOpen(false)}
                sx={{
                  borderRadius: 2,
                  py: 1.2,
                  '&.Mui-selected': {
                    bgcolor: 'action.selected',
                    color: 'primary.main',
                    fontWeight: 600,
                    '& .MuiListItemIcon-root': {
                      color: 'primary.main',
                    },
                    '&:hover': {
                      bgcolor: 'action.selected',
                    },
                  },
                  '&:hover': {
                    bgcolor: 'action.hover',
                  },
                }}
              >
                <ListItemIcon
                  sx={{ minWidth: 40, color: isSelected ? 'primary.main' : 'text.secondary' }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontSize: '0.9rem',
                    fontWeight: isSelected ? 600 : 500,
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      <Divider sx={{ borderColor: 'divider' }} />

      <Box sx={{ p: 2, bgcolor: 'action.hover' }}>
        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
            <Avatar
              sx={{
                width: 36,
                height: 36,
                fontSize: '0.875rem',
                backgroundColor: 'primary.main',
                color: 'primary.contrastText',
                fontWeight: 600,
              }}
            >
              {user?.fullName?.charAt(0) || 'U'}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 600, textOverflow: 'ellipsis' }}>
                {user?.fullName || 'Usuario'}
              </Typography>
            </Box>
          </Stack>

          <IconButton
            onClick={logout}
            size="small"
            sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
            title="Cerrar Sesión"
          >
            <LogoutIcon fontSize="small" />
          </IconButton>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', backgroundColor: 'background.default' }}>
      <AppBar
        position="fixed"
        color="default"
        sx={{
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { md: `${DRAWER_WIDTH}px` },
          backgroundColor: 'background.paper',
          color: 'text.primary',
          backdropFilter: 'blur(12px)',
          borderBottom: 1,
          borderColor: 'divider',
          boxShadow: 'none',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between' }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>

          <Typography variant="h6" noWrap component="div" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>
            {isFloorStaff ? 'Operación de Sala' : 'Panel de Control'}
          </Typography>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <ThemeToggle size="small" />
            {activeRestaurantName && !isSuperadmin && (
              <Chip
                icon={<StoreIcon sx={{ fontSize: 16 }} />}
                label={activeRestaurantName}
                variant="outlined"
                size="small"
                sx={{ borderColor: 'divider', color: 'text.secondary' }}
              />
            )}
            <Chip
              label={getRoleLabel(user?.systemRole, activeStaffRole)}
              color={isSuperadmin ? 'secondary' : 'default'}
              size="small"
              sx={{ fontWeight: 600 }}
            />
          </Box>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
        >
          {drawerContent}
        </Drawer>

        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH },
          }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={(theme) => ({
          flexGrow: 1,
          p: { xs: 2, sm: 3, md: 4 },
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          mt: '64px',
          background: `radial-gradient(circle at top right, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 70%)`,
          minHeight: 'calc(100vh - 64px)',
        })}
      >
        <Container maxWidth="xl" sx={{ p: 0 }}>
          {children}
        </Container>
      </Box>
    </Box>
  );
}
