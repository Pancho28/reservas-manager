'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Grid,
  InputAdornment,
  Pagination,
  Stack,
  TextField,
  Typography,
  Button,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import RestaurantMenuIcon from '@mui/icons-material/RestaurantMenu';
import { IRestaurantListItem } from '@reservas/shared';
import {
  useMarketplaceCities,
  useMarketplaceRestaurants,
} from '@/hooks/useMarketplace';

function RestaurantMarketplaceCard({
  restaurant,
}: {
  restaurant: IRestaurantListItem;
}) {
  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        border: 1,
        borderColor: 'divider',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
        '&:hover': {
          transform: 'translateY(-3px)',
          boxShadow: 6,
        },
      }}
    >
      <CardContent sx={{ flexGrow: 1 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          sx={{ mb: 1.5 }}
        >
          <Chip
            icon={<LocationOnOutlinedIcon fontSize="small" />}
            label={restaurant.cityName || 'Ciudad'}
            size="small"
            variant="outlined"
            sx={{ borderColor: 'divider', fontWeight: 500 }}
          />
          <Stack direction="row" spacing={0.5} alignItems="center">
            <StarRoundedIcon sx={{ color: 'warning.main', fontSize: 20 }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {restaurant.avgRating.toFixed(2)}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              ({restaurant.totalReviews})
            </Typography>
          </Stack>
        </Stack>

        <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.75 }}>
          {restaurant.name}
        </Typography>

        <Typography
          variant="body2"
          sx={{ color: 'text.secondary', mb: 1.5, minHeight: 40 }}
        >
          {restaurant.description ||
            'Experiencia gastronómica con reserva inteligente y atención de sala.'}
        </Typography>

        <Typography
          variant="caption"
          sx={{ display: 'block', color: 'text.secondary', mb: 2 }}
        >
          {restaurant.address}
        </Typography>
      </CardContent>

      <Box sx={{ p: 2, pt: 0 }}>
        <Button
          component={Link}
          href={`/restaurantes/${restaurant.slug}`}
          variant="contained"
          color="primary"
          fullWidth
          startIcon={<RestaurantMenuIcon />}
          sx={{ fontWeight: 600 }}
        >
          Ver Perfil y Horarios
        </Button>
      </Box>
    </Card>
  );
}

export function MarketplaceCatalog() {
  const [selectedCitySlug, setSelectedCitySlug] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const { data: cities = [] } = useMarketplaceCities();
  const { data: catalogResponse, isLoading } = useMarketplaceRestaurants({
    citySlug: selectedCitySlug || undefined,
    search: search.trim() || undefined,
    page,
    limit: 12,
  });

  const restaurants = catalogResponse?.data || [];
  const meta = catalogResponse?.meta;

  const handleSelectCity = (slug: string) => {
    setSelectedCitySlug(slug);
    setPage(1);
  };

  return (
    <Box sx={{ mb: 8 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', md: 'center' }}
        spacing={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5 }}>
            Explora Restaurantes Disponibles
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Filtra por ciudad o busca tu propuesta gastronómica favorita
          </Typography>
        </Box>

        <TextField
          size="small"
          placeholder="Buscar por nombre, cocina o dirección..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          sx={{ minWidth: { xs: '100%', md: 340 }, bgcolor: 'background.paper' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            ),
          }}
        />
      </Stack>

      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        flexWrap="wrap"
        sx={{ mb: 4 }}
      >
        <Chip
          label="Todas las ciudades"
          clickable
          color={selectedCitySlug === '' ? 'primary' : 'default'}
          variant={selectedCitySlug === '' ? 'filled' : 'outlined'}
          onClick={() => handleSelectCity('')}
          sx={{ fontWeight: 600 }}
        />
        {cities.map((city) => {
          const isSelected = selectedCitySlug === city.slug;
          const countSuffix =
            typeof city.restaurantCount === 'number'
              ? ` (${city.restaurantCount})`
              : '';
          return (
            <Chip
              key={city.id}
              label={`${city.name}${countSuffix}`}
              clickable
              color={isSelected ? 'primary' : 'default'}
              variant={isSelected ? 'filled' : 'outlined'}
              onClick={() => handleSelectCity(city.slug)}
              sx={{ fontWeight: 600 }}
            />
          );
        })}
      </Stack>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress color="primary" />
        </Box>
      ) : restaurants.length === 0 ? (
        <Card sx={{ p: 4, textAlign: 'center', border: 1, borderColor: 'divider' }}>
          <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.5 }}>
            No se encontraron restaurantes
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Intenta cambiar la ciudad seleccionada o el término de búsqueda.
          </Typography>
        </Card>
      ) : (
        <>
          <Grid container spacing={3}>
            {restaurants.map((restaurant) => (
              <Grid item xs={12} sm={6} md={4} key={restaurant.id}>
                <RestaurantMarketplaceCard restaurant={restaurant} />
              </Grid>
            ))}
          </Grid>

          {meta && meta.totalPages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
              <Pagination
                count={meta.totalPages}
                page={page}
                onChange={(_e, nextPage) => setPage(nextPage)}
                color="primary"
              />
            </Box>
          )}
        </>
      )}
    </Box>
  );
}

