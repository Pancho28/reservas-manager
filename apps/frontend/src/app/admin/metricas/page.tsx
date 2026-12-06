'use client';

import React from 'react';
import { Alert, Box, CircularProgress, Grid, Typography } from '@mui/material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import {
  DimensionScoresCard,
  KpiSummaryGrid,
  StatusDistributionCard,
  TopRestaurantsTable,
} from '@/components/admin/AnalyticsBreakdown';
import { useSaasAnalytics } from '@/hooks/useReviews';

/**
 * Tablero ejecutivo de métricas globales SaaS exclusivo para SUPERADMIN.
 */
export default function AdminMetricsPage() {
  const { data, isLoading, isError } = useSaasAnalytics();

  return (
    <DashboardLayout>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.5 }}>
          Analítica Global de Plataforma
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Consolidado en tiempo real de ocupación, no-show y reputación verificada.
        </Typography>
      </Box>

      {isLoading ? (
        <Box sx={{ py: 8, textAlign: 'center' }}>
          <CircularProgress />
        </Box>
      ) : isError || !data ? (
        <Alert severity="error">
          No fue posible cargar las métricas globales. Verifica permisos de Super Administrador.
        </Alert>
      ) : (
        <Grid container spacing={3}>
          <KpiSummaryGrid summary={data} />
          <Grid item xs={12} md={6}>
            <StatusDistributionCard summary={data} />
          </Grid>
          <Grid item xs={12} md={6}>
            <DimensionScoresCard summary={data} />
          </Grid>
          <Grid item xs={12}>
            <TopRestaurantsTable items={data.topRestaurants} />
          </Grid>
        </Grid>
      )}
    </DashboardLayout>
  );
}
