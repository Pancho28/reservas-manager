import { IReviewDispatchJobPayload } from '@reservas/shared';

export const REVIEW_DISPATCH_QUEUE = 'review-dispatch';
export const REVIEW_DISPATCH_QUEUE_TOKEN = 'BullQueue_review-dispatch';
export const SEND_REVIEW_INVITATION_JOB = 'send-review-invitation';
export const REVIEW_INVITATION_DELAY_MS = 86_400_000;

export interface IReviewDispatchQueue {
  add(
    name: string,
    data: IReviewDispatchJobPayload,
    options?: { delay?: number }
  ): Promise<unknown>;
}

/**
 * Helper compartido (DRY) para encolar de forma segura el envío de encuesta tras 24 horas.
 */
export async function scheduleReviewInvitationJob(
  queue: IReviewDispatchQueue | undefined,
  payload: IReviewDispatchJobPayload
): Promise<boolean> {
  if (!queue || !payload.guestEmail) {
    return false;
  }
  await queue.add(SEND_REVIEW_INVITATION_JOB, payload, {
    delay: REVIEW_INVITATION_DELAY_MS,
  });
  return true;
}
