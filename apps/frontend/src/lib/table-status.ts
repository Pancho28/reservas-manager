import { TableStatusEnum } from '@reservas/shared';
import { brandTokens } from '@/lib/theme/tokens';

export type TableStatusPaletteColor = 'success' | 'info' | 'warning' | 'secondary';

export interface TableStatusMeta {
  label: string;
  paletteColor: TableStatusPaletteColor;
  accentToken: string;
}

/**
 * Mapa centralizado de estados de mesa en español, claves semánticas MUI y token de marca.
 */
export const TABLE_STATUS_CONFIG: Record<TableStatusEnum, TableStatusMeta> = {
  [TableStatusEnum.AVAILABLE]: {
    label: 'Disponible',
    paletteColor: 'success',
    accentToken: brandTokens.tableStatus.AVAILABLE,
  },
  [TableStatusEnum.RESERVED]: {
    label: 'Reservada',
    paletteColor: 'info',
    accentToken: brandTokens.tableStatus.RESERVED,
  },
  [TableStatusEnum.OCCUPIED]: {
    label: 'Ocupada',
    paletteColor: 'warning',
    accentToken: brandTokens.tableStatus.OCCUPIED,
  },
  [TableStatusEnum.CLEANING]: {
    label: 'En Limpieza',
    paletteColor: 'secondary',
    accentToken: brandTokens.tableStatus.CLEANING,
  },
};

/**
 * Devuelve etiqueta legible y clave de color semántica para un estado de mesa.
 */
export function getTableStatusMeta(status: TableStatusEnum): TableStatusMeta {
  return TABLE_STATUS_CONFIG[status] ?? TABLE_STATUS_CONFIG[TableStatusEnum.AVAILABLE];
}
