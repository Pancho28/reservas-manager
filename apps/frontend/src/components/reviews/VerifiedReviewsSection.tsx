'use client';

import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import { IRestaurantReviewPublicItem } from '@reservas/shared';
import { useRestaurantReviews } from '@/hooks/useReviews';
import { formatIsoDateToDisplay } from '@/lib/date-utils';

function formatReviewDate(isoDate: string): string {
  return formatIsoDateToDisplay(isoDate);
}

function ReviewItemCard({ review }: { review: IRestaurantReviewPublicItem }) {
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <VerifiedOutlinedIcon color="success" fontSize="small" />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {review.customerName}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <StarRoundedIcon color="warning" fontSize="small" />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {review.overallScore.toFixed(2)}
            </Typography>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: 1.5 }}>
          <Chip size="small" label={`Comida ${review.ratingFood}/5`} variant="outlined" />
          <Chip size="small" label={`Ambiente ${review.ratingAmbiance}/5`} variant="outlined" />
          <Chip size="small" label={`Servicio ${review.ratingService}/5`} variant="outlined" />
        </Stack>

        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
          {review.comment || 'El comensal calificó su experiencia sin comentarios adicionales.'}
        </Typography>

        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
          {formatReviewDate(review.createdAt)}
        </Typography>
      </CardContent>
    </Card>
  );
}

/**
 * Sección pública de reseñas verificadas de comensales que asistieron al local.
 */
export function VerifiedReviewsSection({ slug }: { slug: string }) {
  const { data: reviews = [], isLoading } = useRestaurantReviews(slug);

  return (
    <Box sx={{ mt: 5 }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        <RateReviewOutlinedIcon color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Reseñas Verificadas
        </Typography>
      </Stack>
      <Divider sx={{ mb: 3 }} />

      {isLoading ? (
        <Box sx={{ py: 4, textAlign: 'center' }}>
          <CircularProgress size={28} />
        </Box>
      ) : reviews.length === 0 ? (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Aún no hay reseñas verificadas publicadas para este restaurante.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2.5}>
          {reviews.map((review) => (
            <Grid item xs={12} md={6} key={review.id}>
              <ReviewItemCard review={review} />
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}
