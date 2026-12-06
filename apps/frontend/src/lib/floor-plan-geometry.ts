import { IFloorPlanTable } from '@reservas/shared';

export interface IGridPoint {
  gridX: number;
  gridY: number;
}

export interface IRectBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

const MIN_GRID_COORD = 80;
const MAX_GRID_COORD = 920;
const CANDIDATE_X_SLOTS = [160, 320, 480, 640, 800];
const CANDIDATE_Y_SLOTS = [180, 360, 540, 720, 860];
const COLLISION_DISTANCE = 90;

export function clampGridCoord(value: number): number {
  if (!Number.isFinite(value)) return 200;
  return Math.min(MAX_GRID_COORD, Math.max(MIN_GRID_COORD, Math.round(value)));
}

export function clientPointToGridCoords(
  clientX: number,
  clientY: number,
  bounds: IRectBounds
): IGridPoint {
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY) || bounds.width <= 0 || bounds.height <= 0) {
    return { gridX: 200, gridY: 200 };
  }

  const normalizedX = ((clientX - bounds.left) / bounds.width) * 1000;
  const normalizedY = ((clientY - bounds.top) / bounds.height) * 1000;

  return {
    gridX: clampGridCoord(normalizedX),
    gridY: clampGridCoord(normalizedY),
  };
}

function isSlotOccupied(
  candidate: IGridPoint,
  existingTables: Array<Pick<IFloorPlanTable, 'gridX' | 'gridY'>>
): boolean {
  return existingTables.some(
    (table) =>
      Math.abs(table.gridX - candidate.gridX) < COLLISION_DISTANCE &&
      Math.abs(table.gridY - candidate.gridY) < COLLISION_DISTANCE
  );
}

export function computeDefaultTablePosition(
  existingTables: Array<Pick<IFloorPlanTable, 'gridX' | 'gridY'>>
): IGridPoint {
  for (const gridY of CANDIDATE_Y_SLOTS) {
    for (const gridX of CANDIDATE_X_SLOTS) {
      const candidate = { gridX, gridY };
      if (!isSlotOccupied(candidate, existingTables)) {
        return candidate;
      }
    }
  }

  const offset = (existingTables.length * 45) % 720;
  return {
    gridX: clampGridCoord(120 + offset),
    gridY: clampGridCoord(160 + ((existingTables.length * 65) % 680)),
  };
}

function extractZonePattern(
  zoneName: string,
  zoneTables: Array<Pick<IFloorPlanTable, 'identifier'>>
): { prefix: string; nextNumber: number } {
  let matchedPrefix: string | null = null;
  let maxNumber = 0;

  for (const table of zoneTables) {
    const match = table.identifier.trim().match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ-]+?)\s*(\d+)$/);
    if (!match) continue;
    const num = Number.parseInt(match[2], 10);
    if (!matchedPrefix) matchedPrefix = match[1].toUpperCase();
    if (num > maxNumber) maxNumber = num;
  }

  if (matchedPrefix) {
    return { prefix: matchedPrefix, nextNumber: maxNumber + 1 };
  }

  const normalized = zoneName.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const initialMatch = normalized.match(/[A-Za-z]/);
  return { prefix: initialMatch ? initialMatch[0].toUpperCase() : 'M', nextNumber: 1 };
}

export function suggestNextTableIdentifier(
  zoneName: string,
  zoneTables: Array<Pick<IFloorPlanTable, 'identifier'>>,
  allRestaurantTables: Array<Pick<IFloorPlanTable, 'identifier'>>
): string {
  const { prefix, nextNumber } = extractZonePattern(zoneName, zoneTables);
  const used = new Set(allRestaurantTables.map((t) => t.identifier.trim().toUpperCase()));

  let candidateNum = nextNumber;
  while (used.has(`${prefix}${candidateNum}`.toUpperCase())) {
    candidateNum += 1;
  }

  return `${prefix}${candidateNum}`;
}
