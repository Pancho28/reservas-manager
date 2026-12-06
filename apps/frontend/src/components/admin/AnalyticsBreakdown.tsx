'use client';

import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import StorefrontIcon from '@mui/icons-material/Storefront';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import EventBusyIcon from '@mui/icons-material/EventBusy';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { ISaasAnalyticsSummary, ISaasRestaurantMetricItem } from '@reservas/shared';

type PaletteTone = 'primary' | 'success' | 'warning' | 'info' | 'error';

interface KpiStatCardProps {
  label: string;
  value: string | number;
  subtitle: string;
  tone: PaletteTone;
  icon: React.ReactNode;
}

export function KpiStatCard({ label, value, subtitle, tone, icon }: KpiStatCardProps) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
            {label}
          </Typography>
          <Box sx={{ color: `${tone}.main`, display: 'flex' }}>{icon}</Box>
        </Stack>
        <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.5 }}>
          {value}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {subtitle}
        </Typography>
      </CardContent>
    </Card>
  );
}

/**
 * Grilla superior DRY con los 4 indicadores principales de plataforma SaaS.
 */
export function KpiSummaryGrid({ summary }: { summary: ISaasAnalyticsSummary }) {
  const cards: KpiStatCardProps[] = [
    {
      label: 'Usuarios Registrados',
      value: summary.totalUsers,
      subtitle: 'Cuentas activas en la plataforma',
      tone: 'primary',
      icon: <PeopleAltIcon />,
    },
    {
      label: 'Restaurantes',
      value: summary.totalRestaurants,
      subtitle: 'Locales afiliados al SaaS',
      tone: 'info',
      icon: <StorefrontIcon />,
    },
    {
      label: 'Reservas Totales',
      value: summary.totalReservations,
      subtitle: `Asistencia efectiva: ${summary.attendanceRate}%`,
      tone: 'success',
      icon: <EventAvailableIcon />,
    },
    {
      label: 'Tasa de No-Show',
      value: `${summary.noShowRate}%`,
      subtitle: `${summary.reservationsByStatus.NO_SHOW} reservas no asistidas`,
      tone: 'warning',
      icon: <EventBusyIcon />,
    },
  ];

  return (
    <>
      {cards.map((card) => (
        <Grid item xs={12} sm={6} lg={3} key={card.label}>
          <KpiStatCard {...card} />
        </Grid>
      ))}
    </>
  );
}

const STATUS_ROWS: Array<{
  key: keyof ISaasAnalyticsSummary['reservationsByStatus'];
  label: string;
  tone: PaletteTone;
}> = [
  { key: 'ATTENDED', label: 'Asistidas', tone: 'success' },
  { key: 'CONFIRMED', label: 'Confirmadas', tone: 'primary' },
  { key: 'PENDING', label: 'Pendientes', tone: 'warning' },
  { key: 'CANCELLED', label: 'Canceladas', tone: 'info' },
  { key: 'NO_SHOW', label: 'No-Show', tone: 'error' },
];

export function StatusDistributionCard({ summary }: { summary: ISaasAnalyticsSummary }) {
  const denominator = Math.max(summary.totalReservations, 1);

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Distribución de Reservas
          </Typography>
          <Chip size="small" color="success" label={`${summary.attendanceRate}%`} />
        </Stack>
        <Stack spacing={2}>
          {STATUS_ROWS.map((row) => {
            const count = summary.reservationsByStatus[row.key];
            const percent = Math.round((count / denominator) * 100);
            return (
              <Box key={row.key}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.label}</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {count} ({percent}%)
                  </Typography>
                </Stack>
                <LinearProgress variant="determinate" value={percent} color={row.tone} sx={{ height: 8, borderRadius: 4 }} />
              </Box>
            );
          })}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function DimensionScoresCard({ summary }: { summary: ISaasAnalyticsSummary }) {
  const items = [
    { label: 'Comida', value: summary.averageScores.food },
    { label: 'Ambiente', value: summary.averageScores.ambiance },
    { label: 'Servicio', value: summary.averageScores.service },
  ];

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
          Calidad Gastronómica Global
        </Typography>
        <Stack direction="row" spacing={1.5} alignItems="baseline" sx={{ mb: 3 }}>
          <StarRoundedIcon color="warning" sx={{ fontSize: 34 }} />
          <Typography variant="h3" sx={{ fontWeight: 800 }}>
            {summary.averageScores.overall.toFixed(2)}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            sobre 5.00 ({summary.totalReviews} reseñas)
          </Typography>
        </Stack>
        <Stack spacing={2}>
          {items.map((item) => (
            <Box key={item.label}>
              <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.label}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.value.toFixed(2)}</Typography>
              </Stack>
              <LinearProgress variant="determinate" value={(item.value / 5) * 100} color="warning" sx={{ height: 8, borderRadius: 4 }} />
            </Box>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function TopRestaurantsTable({ items }: { items: ISaasRestaurantMetricItem[] }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
          Ranking de Desempeño por Restaurante
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Restaurante</TableCell>
                <TableCell align="right">Reservas</TableCell>
                <TableCell align="right">Asistidas</TableCell>
                <TableCell align="right">No-Show</TableCell>
                <TableCell align="right">Calificación</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">Sin restaurantes registrados.</TableCell>
                </TableRow>
              ) : (
                items.map((row) => (
                  <TableRow key={row.restaurantId} hover>
                    <TableCell sx={{ fontWeight: 600 }}>{row.name}</TableCell>
                    <TableCell align="right">{row.totalReservations}</TableCell>
                    <TableCell align="right">{row.attendedReservations}</TableCell>
                    <TableCell align="right">{row.noShowReservations}</TableCell>
                    <TableCell align="right">
                      <Chip size="small" color="warning" variant="outlined" label={`${row.avgRating.toFixed(2)} (${row.totalReviews})`} />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  );
}
