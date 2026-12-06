import { ReservationStatusEnum } from '@reservas/shared';

export type ReservationStatusChipColor =
  | 'warning'
  | 'success'
  | 'info'
  | 'error'
  | 'default';

export interface ReservationStatusMeta {
  label: string;
  color: ReservationStatusChipColor;
}

/**
 * Mapa centralizado de etiquetas en español y colores semánticos MUI por estado de reserva.
 */
export const RESERVATION_STATUS_CONFIG: Record<
  ReservationStatusEnum,
  ReservationStatusMeta
> = {
  [ReservationStatusEnum.PENDING]: { label: 'Pendiente', color: 'warning' },
  [ReservationStatusEnum.CONFIRMED]: { label: 'Confirmada', color: 'success' },
  [ReservationStatusEnum.ATTENDED]: { label: 'Atendida', color: 'info' },
  [ReservationStatusEnum.CANCELLED]: { label: 'Cancelada', color: 'error' },
  [ReservationStatusEnum.NO_SHOW]: { label: 'No se presentó', color: 'default' },
};

/**
 * Devuelve la etiqueta legible y color de tema MUI correspondientes a un estado de reserva.
 */
export function getReservationStatusMeta(
  status: ReservationStatusEnum,
): ReservationStatusMeta {
  return RESERVATION_STATUS_CONFIG[status] ?? {
    label: status,
    color: 'default',
  };
}

/**
 * Determina si una reserva aún admite cancelación o cambio de asistencia operativo.
 */
export function isReservationActiveStatus(status: ReservationStatusEnum): boolean {
  return (
    status === ReservationStatusEnum.PENDING ||
    status === ReservationStatusEnum.CONFIRMED
  );
}

/**
 * Extrae de forma segura un mensaje legible desde una excepción capturada.
 */
export function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}
