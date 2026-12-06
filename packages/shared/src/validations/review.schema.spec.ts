import { createReviewSchema } from './review.schema.js';

describe('review.schema', () => {
  const validReservationId = 'a1b2c3d4-e5f6-4a8b-9c0d-1e2f3a4b5c6d';

  it('debe aceptar una reseña multidimensional válida con comentario opcional', () => {
    const valid = createReviewSchema.safeParse({
      reservationId: validReservationId,
      manageToken: 'tok_live_7f8a9b0c1d2e',
      ratingFood: 5,
      ratingAmbiance: 4,
      ratingService: 5,
      comment: 'Excelente atención y comida.',
    });
    expect(valid.success).toBe(true);

    const withoutComment = createReviewSchema.safeParse({
      reservationId: validReservationId,
      manageToken: 'tok_live_7f8a9b0c1d2e',
      ratingFood: '3',
      ratingAmbiance: 4,
      ratingService: 5,
    });
    expect(withoutComment.success).toBe(true);
  });

  it('debe rechazar calificaciones fuera del rango 1..5 o token inválido', () => {
    const outOfRange = createReviewSchema.safeParse({
      reservationId: validReservationId,
      manageToken: 'tok_live_7f8a9b0c1d2e',
      ratingFood: 6,
      ratingAmbiance: 0,
      ratingService: 4,
    });
    expect(outOfRange.success).toBe(false);

    const shortToken = createReviewSchema.safeParse({
      reservationId: validReservationId,
      manageToken: 'abc',
      ratingFood: 4,
      ratingAmbiance: 4,
      ratingService: 4,
    });
    expect(shortToken.success).toBe(false);
  });
});
