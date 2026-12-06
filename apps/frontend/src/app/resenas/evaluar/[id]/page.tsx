'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  Alert,
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Divider,
  Rating,
  Stack,
  TextField,
  Toolbar,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { createReviewSchema, IManageReservationDetail } from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { useManageReservation } from '@/hooks/useReservations';
import { useCreateReview } from '@/hooks/useReviews';

function EvaluateTopBar() {
  return (
    <AppBar position="sticky" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
      <Toolbar sx={{ justifyContent: 'space-between', maxWidth: 880, width: '100%', mx: 'auto' }}>
        <Button component={Link} href="/" startIcon={<ArrowBackIcon />} color="inherit">
          Volver al marketplace
        </Button>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, display: { xs: 'none', sm: 'block' } }}>
          Evaluación de Experiencia
        </Typography>
        <ThemeToggle />
      </Toolbar>
    </AppBar>
  );
}

interface DimensionRatingRowProps {
  name: string;
  label: string;
  value: number;
  onChange: (next: number) => void;
}

function DimensionRatingRow({ name, label, value, onChange }: DimensionRatingRowProps) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        {label}
      </Typography>
      <Rating
        name={name}
        value={value}
        size="large"
        getLabelText={(score) => `${label}: ${score} de 5`}
        onChange={(_, nextValue) => {
          if (nextValue !== null) onChange(nextValue);
        }}
      />
    </Stack>
  );
}

function EvaluateSuccessView({ overallScore }: { overallScore: number }) {
  return (
    <Card>
      <CardContent sx={{ p: 4, textAlign: 'center' }}>
        <CheckCircleOutlineIcon color="success" sx={{ fontSize: 56, mb: 1.5 }} />
        <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>
          ¡Gracias por tu reseña!
        </Typography>
        <Typography variant="body1" sx={{ color: 'text.secondary', mb: 3 }}>
          Tu opinión verificada ya forma parte del promedio del restaurante ({overallScore.toFixed(2)} / 5.00).
        </Typography>
        <Button component={Link} href="/" variant="contained">
          Explorar más restaurantes
        </Button>
      </CardContent>
    </Card>
  );
}

function useReviewSubmission(reservationId: string, manageToken: string) {
  const { enqueueSnackbar } = useSnackbar();
  const createReview = useCreateReview();
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);

  const submit = async (ratings: {
    ratingFood: number;
    ratingAmbiance: number;
    ratingService: number;
    comment: string;
  }) => {
    setCommentError(null);
    const parsed = createReviewSchema.safeParse({
      reservationId,
      manageToken,
      ...ratings,
      comment: ratings.comment.trim() || undefined,
    });
    if (!parsed.success) {
      const commentIssue = parsed.error.issues.find((i) => i.path[0] === 'comment');
      if (commentIssue) setCommentError(commentIssue.message);
      enqueueSnackbar(parsed.error.issues[0]?.message ?? 'Revisa los campos de calificación.', {
        variant: 'warning',
      });
      return;
    }
    try {
      const result = await createReview.mutateAsync(parsed.data);
      setSubmittedScore(result.overallScore);
      enqueueSnackbar('¡Reseña registrada con éxito!', { variant: 'success' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo guardar tu reseña.';
      enqueueSnackbar(message, { variant: 'error' });
    }
  };

  return {
    submit,
    submittedScore,
    commentError,
    clearCommentError: () => setCommentError(null),
    isPending: createReview.isPending,
  };
}

interface EvaluateFormCardProps {
  reservation: IManageReservationDetail;
  reservationId: string;
  manageToken: string;
}

function EvaluateFormCard({ reservation, reservationId, manageToken }: EvaluateFormCardProps) {
  const [ratingFood, setRatingFood] = useState(5);
  const [ratingAmbiance, setRatingAmbiance] = useState(5);
  const [ratingService, setRatingService] = useState(5);
  const [comment, setComment] = useState('');
  const { submit, submittedScore, commentError, clearCommentError, isPending } = useReviewSubmission(
    reservationId,
    manageToken
  );

  if (submittedScore !== null) {
    return <EvaluateSuccessView overallScore={submittedScore} />;
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void submit({ ratingFood, ratingAmbiance, ratingService, comment });
  };

  return (
    <Card component="form" onSubmit={handleSubmit}>
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
          <StarRoundedIcon color="warning" />
          <Typography variant="overline" sx={{ color: 'text.secondary', fontWeight: 700 }}>
            Experiencia Verificada
          </Typography>
        </Stack>
        <Typography variant="h5" sx={{ fontWeight: 800, mb: 0.5 }}>{reservation.restaurant.name}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
          Hola {reservation.customerName}, califica tu visita del {reservation.reservationDate.slice(0, 10)}.
        </Typography>
        <Divider sx={{ mb: 3 }} />
        <Stack spacing={2.5} sx={{ mb: 3 }}>
          <DimensionRatingRow name="ratingFood" label="Comida" value={ratingFood} onChange={setRatingFood} />
          <DimensionRatingRow name="ratingAmbiance" label="Ambiente" value={ratingAmbiance} onChange={setRatingAmbiance} />
          <DimensionRatingRow name="ratingService" label="Servicio" value={ratingService} onChange={setRatingService} />
        </Stack>
        <TextField
          label="Comentario (opcional)"
          multiline
          minRows={3}
          fullWidth
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            clearCommentError();
          }}
          inputProps={{ maxLength: 1000 }}
          error={Boolean(commentError)}
          helperText={commentError || `${comment.length}/1000 caracteres`}
          placeholder="Cuéntanos qué te gustó o qué podríamos mejorar..."
          sx={{ mb: 3 }}
        />
        <Button type="submit" variant="contained" size="large" fullWidth disabled={isPending}>
          {isPending ? 'Enviando calificación...' : 'Enviar Calificación'}
        </Button>
      </CardContent>
    </Card>
  );
}

function EvaluateFormContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const reservationId = params?.id ?? '';
  const manageToken = searchParams.get('token') ?? '';
  const { data: reservation, isLoading, isError } = useManageReservation(manageToken);

  if (isLoading) {
    return <Box sx={{ py: 8, textAlign: 'center' }}><CircularProgress /></Box>;
  }
  if (!manageToken || isError || !reservation) {
    return (
      <Alert severity="error">
        Enlace de evaluación inválido o expirado. Verifica el enlace enviado a tu correo electrónico.
      </Alert>
    );
  }
  return <EvaluateFormCard reservation={reservation} reservationId={reservationId} manageToken={manageToken} />;
}

/**
 * Vista pública para evaluar una reserva asistida en 3 dimensiones.
 */
export default function EvaluateReservationPage() {
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <EvaluateTopBar />
      <Container maxWidth="sm" sx={{ py: { xs: 4, md: 6 } }}>
        <Suspense fallback={<CircularProgress />}>
          <EvaluateFormContent />
        </Suspense>
      </Container>
    </Box>
  );
}
