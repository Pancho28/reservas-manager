'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DeckOutlinedIcon from '@mui/icons-material/DeckOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { IOperatingHours, IRestaurantZone } from '@reservas/shared';
import { PublicPageShell } from '@/components/layout/PublicPageShell';
import { AvailabilityChecker } from '@/components/marketplace/AvailabilityChecker';
import { VerifiedReviewsSection } from '@/components/reviews/VerifiedReviewsSection';
import { useRestaurantDetail } from '@/hooks/useMarketplace';
import { groupOperatingHoursForDisplay } from '@/lib/operating-hours-format';

function OperatingHoursSection({ hours }: { hours: IOperatingHours[] }) {
  const grouped = groupOperatingHoursForDisplay(hours, new Date().getDay());

  if (grouped.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Horarios en actualización por la administración del local.
      </Typography>
    );
  }

  return (
    <Stack spacing={1.25}>
      {grouped.map((row) => (
        <Box
          key={row.key}
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
            py: 1.25,
            px: 1.5,
            borderRadius: 2,
            bgcolor: 'action.hover',
            border: 1,
            borderColor: row.includesToday ? 'primary.main' : 'divider',
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {row.dayLabel}
            </Typography>
            {row.includesToday && <Chip label="Hoy" size="small" color="primary" />}
          </Stack>

          {row.isClosed ? (
            <Chip label="Cerrado" size="small" variant="outlined" />
          ) : (
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              {row.shifts.map((shift) => (
                <Chip
                  key={`${row.key}-${shift.shiftName}-${shift.timeRange}`}
                  label={`${shift.shiftName} · ${shift.timeRange}`}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ fontWeight: 600 }}
                />
              ))}
            </Stack>
          )}
        </Box>
      ))}
    </Stack>
  );
}

function ZonePreferenceCard({
  zone,
  selected,
  onSelect,
}: {
  zone: IRestaurantZone;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: 2,
        borderWidth: selected ? 2 : 1,
        borderColor: selected ? 'secondary.main' : 'divider',
        bgcolor: selected ? 'action.selected' : 'background.default',
      }}
    >
      <CardActionArea onClick={onSelect} sx={{ p: 1.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <DeckOutlinedIcon color={selected ? 'secondary' : 'action'} />
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {zone.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {selected ? 'Preferido para tu reserva' : 'Tocar para preferir este ambiente'}
              </Typography>
            </Box>
          </Stack>
          {selected && <CheckCircleIcon color="secondary" fontSize="small" />}
        </Stack>
      </CardActionArea>
    </Card>
  );
}

function ZonesPreferenceSection({
  zones,
  selectedZoneName,
  onToggleZone,
}: {
  zones: IRestaurantZone[];
  selectedZoneName: string | null;
  onToggleZone: (zoneName: string) => void;
}) {
  if (zones.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Salón general disponible para reservas.
      </Typography>
    );
  }

  return (
    <Stack spacing={1.25}>
      {zones.map((zone) => (
        <ZonePreferenceCard
          key={zone.id}
          zone={zone}
          selected={selectedZoneName === zone.name}
          onSelect={() => onToggleZone(zone.name)}
        />
      ))}
    </Stack>
  );
}

export default function RestaurantDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  const { data: restaurant, isLoading, isError } = useRestaurantDetail(slug);
  const [selectedZoneName, setSelectedZoneName] = useState<string | null>(null);

  if (isLoading) {
    return (
      <PublicPageShell activeRoute="restaurant">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 10 }}>
          <CircularProgress color="primary" />
        </Box>
      </PublicPageShell>
    );
  }

  if (isError || !restaurant) {
    return (
      <PublicPageShell activeRoute="restaurant">
        <Card sx={{ maxWidth: 520, mx: 'auto', p: 4, textAlign: 'center', border: 1, borderColor: 'divider' }}>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
            Restaurante no disponible
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
            El local que buscas no existe o se encuentra temporalmente inactivo.
          </Typography>
          <Button
            component={Link}
            href="/"
            variant="contained"
            color="primary"
            startIcon={<ArrowBackIcon />}
          >
            Volver al Catálogo
          </Button>
        </Card>
      </PublicPageShell>
    );
  }

  const handleToggleZone = (zoneName: string) => {
    setSelectedZoneName((prev) => (prev === zoneName ? null : zoneName));
  };

  return (
    <PublicPageShell activeRoute="restaurant">
      <Box sx={{ mb: 2.5 }}>
        <Button
          component={Link}
          href="/"
          variant="text"
          color="inherit"
          startIcon={<ArrowBackIcon />}
          sx={{ color: 'text.secondary', fontWeight: 600 }}
        >
          Volver al Catálogo
        </Button>
      </Box>

      <Card sx={{ mb: 4, border: 1, borderColor: 'divider' }}>
        <CardContent sx={{ p: { xs: 3, md: 4 } }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
            sx={{ mb: 2 }}
          >
            <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
              <Chip
                icon={<LocationOnOutlinedIcon fontSize="small" />}
                label={restaurant.cityName || 'Ciudad'}
                color="primary"
                variant="outlined"
              />
              <Chip
                icon={<GroupsOutlinedIcon fontSize="small" />}
                label={`Capacidad por turno: ${restaurant.maxPaxPerSlot} personas`}
                variant="outlined"
                sx={{ borderColor: 'divider' }}
              />
            </Stack>

            <Stack direction="row" spacing={0.75} alignItems="center">
              <StarRoundedIcon sx={{ color: 'warning.main', fontSize: 24 }} />
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {restaurant.avgRating.toFixed(2)}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                ({restaurant.totalReviews} reseñas verificadas)
              </Typography>
            </Stack>
          </Stack>

          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1.5 }}>
            {restaurant.name}
          </Typography>

          <Typography variant="body1" sx={{ color: 'text.secondary', mb: 2 }}>
            {restaurant.description ||
              'Propuesta gastronómica de autor con control inteligente de disponibilidad.'}
          </Typography>

          <Typography variant="subtitle2" sx={{ color: 'text.primary' }}>
            Dirección: {restaurant.address}
          </Typography>
        </CardContent>
      </Card>

      <Grid container spacing={3}>
        <Grid item xs={12} md={7}>
          <Card sx={{ height: '100%', border: 1, borderColor: 'divider' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <AccessTimeIcon color="primary" />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  Horarios de Atención
                </Typography>
              </Stack>
              <Divider sx={{ mb: 2 }} />
              <OperatingHoursSection hours={restaurant.operatingHours} />
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ height: '100%', border: 1, borderColor: 'divider' }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <DeckOutlinedIcon color="primary" />
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  Ambientes y Zonas
                </Typography>
              </Stack>
              <Divider sx={{ mb: 2 }} />
              <ZonesPreferenceSection
                zones={restaurant.zones}
                selectedZoneName={selectedZoneName}
                onToggleZone={handleToggleZone}
              />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <AvailabilityChecker
        restaurantId={restaurant.id}
        slug={restaurant.slug}
        maxPaxPerSlot={restaurant.maxPaxPerSlot}
        preferredZoneName={selectedZoneName}
      />

      <VerifiedReviewsSection slug={restaurant.slug} />
    </PublicPageShell>
  );
}
