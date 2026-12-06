'use client';

import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import LocationCityIcon from '@mui/icons-material/LocationCity';
import StorefrontIcon from '@mui/icons-material/Storefront';
import { useSnackbar } from 'notistack';
import { ICity, IRestaurantListItem } from '@reservas/shared';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  useAdminCities,
  useAdminRestaurants,
  useToggleCityStatus,
  useToggleRestaurantStatus,
} from '@/hooks/useRestaurants';
import { CityFormDialog } from '@/components/restaurants/CityFormDialog';
import { RestaurantFormDialog } from '@/components/restaurants/RestaurantFormDialog';

export default function AdminRestaurantsPage() {
  const { enqueueSnackbar } = useSnackbar();
  const [activeTab, setActiveTab] = useState<number>(0);

  // Estados modales
  const [cityModalOpen, setCityModalOpen] = useState(false);
  const [cityToEdit, setCityToEdit] = useState<ICity | null>(null);

  const [restaurantModalOpen, setRestaurantModalOpen] = useState(false);
  const [restaurantToEdit, setRestaurantToEdit] = useState<IRestaurantListItem | null>(null);

  // Queries y mutaciones
  const { data: cities = [], isLoading: isLoadingCities } = useAdminCities();
  const { data: restaurantsData, isLoading: isLoadingRestaurants } = useAdminRestaurants();
  const toggleCityStatus = useToggleCityStatus();
  const toggleRestaurantStatus = useToggleRestaurantStatus();

  const restaurants = restaurantsData?.data || [];

  const handleToggleCity = async (city: ICity) => {
    try {
      await toggleCityStatus.mutateAsync({ id: city.id, isActive: !city.isActive });
      enqueueSnackbar(`Ciudad ${city.isActive ? 'desactivada' : 'activada'} exitosamente`, {
        variant: city.isActive ? 'warning' : 'success',
      });
    } catch {
      enqueueSnackbar('No se pudo cambiar el estado de la ciudad', { variant: 'error' });
    }
  };

  const handleToggleRestaurant = async (rest: IRestaurantListItem) => {
    try {
      await toggleRestaurantStatus.mutateAsync({ id: rest.id, isActive: !rest.isActive });
      enqueueSnackbar(`Restaurante ${rest.isActive ? 'desactivado' : 'activado'} exitosamente`, {
        variant: rest.isActive ? 'warning' : 'success',
      });
    } catch {
      enqueueSnackbar('No se pudo cambiar el estado del restaurante', { variant: 'error' });
    }
  };

  return (
    <DashboardLayout>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
          Gestión de Restaurantes & Ciudades
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Administración centralizada de locales gastronómicos y catálogo de ciudades
        </Typography>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={activeTab} onChange={(_e, val) => setActiveTab(val)}>
          <Tab
            icon={<StorefrontIcon />}
            iconPosition="start"
            label="Restaurantes"
            sx={{ fontWeight: 600 }}
          />
          <Tab
            icon={<LocationCityIcon />}
            iconPosition="start"
            label="Ciudades"
            sx={{ fontWeight: 600 }}
          />
        </Tabs>
      </Box>

      {/* PESTAÑA 0: RESTAURANTES */}
      {activeTab === 0 && (
        <Card sx={{ border: 1, borderColor: 'divider' }}>
          <CardContent>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 2.5 }}
            >
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Locales Gastronómicos ({restaurants.length})
              </Typography>
              <Button
                variant="contained"
                color="primary"
                startIcon={<AddIcon />}
                onClick={() => {
                  setRestaurantToEdit(null);
                  setRestaurantModalOpen(true);
                }}
              >
                Nuevo Restaurante
              </Button>
            </Stack>

            {isLoadingRestaurants ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress color="primary" />
              </Box>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Nombre</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Ciudad</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Dirección</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Rating</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Estado</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        Acciones
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {restaurants.map((rest) => (
                      <TableRow key={rest.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{rest.name}</TableCell>
                        <TableCell>
                          <Chip label={rest.cityName || 'N/A'} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>{rest.address}</TableCell>
                        <TableCell>
                          ⭐ {rest.avgRating.toFixed(2)} ({rest.totalReviews})
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={rest.isActive}
                            size="small"
                            onChange={() => handleToggleRestaurant(rest)}
                            color="success"
                          />
                        </TableCell>
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setRestaurantToEdit(rest);
                              setRestaurantModalOpen(true);
                            }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      )}

      {/* PESTAÑA 1: CIUDADES */}
      {activeTab === 1 && (
        <Card sx={{ border: 1, borderColor: 'divider' }}>
          <CardContent>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              sx={{ mb: 2.5 }}
            >
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Catálogo de Ciudades ({cities.length})
              </Typography>
              <Button
                variant="contained"
                color="primary"
                startIcon={<AddIcon />}
                onClick={() => {
                  setCityToEdit(null);
                  setCityModalOpen(true);
                }}
              >
                Nueva Ciudad
              </Button>
            </Stack>

            {isLoadingCities ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress color="primary" />
              </Box>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Ciudad</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Slug</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>País</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Zona Horaria</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Restaurantes</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Estado</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        Acciones
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {cities.map((city) => (
                      <TableRow key={city.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{city.name}</TableCell>
                        <TableCell>{city.slug}</TableCell>
                        <TableCell>{city.country}</TableCell>
                        <TableCell>{city.timezone}</TableCell>
                        <TableCell>{city.restaurantCount ?? 0}</TableCell>
                        <TableCell>
                          <Switch
                            checked={city.isActive}
                            size="small"
                            onChange={() => handleToggleCity(city)}
                            color="success"
                          />
                        </TableCell>
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setCityToEdit(city);
                              setCityModalOpen(true);
                            }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      )}

      {/* MODALES */}
      <CityFormDialog
        open={cityModalOpen}
        onClose={() => setCityModalOpen(false)}
        cityToEdit={cityToEdit}
      />

      <RestaurantFormDialog
        open={restaurantModalOpen}
        onClose={() => setRestaurantModalOpen(false)}
        restaurantToEdit={restaurantToEdit}
      />
    </DashboardLayout>
  );
}
