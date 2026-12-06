'use client';

import React, { useRef, useState } from 'react';
import {
  Alert,
  Box,
  ButtonBase,
  Chip,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import { IFloorPlanTable, IFloorPlanZone } from '@reservas/shared';
import { clientPointToGridCoords, IGridPoint } from '@/lib/floor-plan-geometry';
import { getTableStatusMeta, TABLE_STATUS_CONFIG } from '@/lib/table-status';

interface FloorPlanCanvas2DProps {
  zones: IFloorPlanZone[];
  activeZoneId: string;
  selectedTableId: string | null;
  onSelectZone: (zoneId: string) => void;
  onSelectTable: (table: IFloorPlanTable) => void;
  editable?: boolean;
  pendingPositions?: Record<string, IGridPoint>;
  onMoveTable?: (tableId: string, gridX: number, gridY: number) => void | Promise<unknown>;
}

interface ActiveDragState {
  tableId: string;
  startClientX: number;
  startClientY: number;
  moved: boolean;
  gridX: number;
  gridY: number;
}

const DRAG_THRESHOLD_PX = 5;

function clampPercentage(coord: number): number {
  const pct = coord / 10;
  return Math.min(92, Math.max(8, pct));
}

function TableStatusLegend() {
  return (
    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
      {Object.entries(TABLE_STATUS_CONFIG).map(([key, meta]) => (
        <Chip key={key} label={meta.label} color={meta.paletteColor} size="small" variant="outlined" />
      ))}
    </Stack>
  );
}

function TableNode2D({
  table,
  displayCoords,
  isSelected,
  isDragging,
  hasPendingMove,
  editable,
  onClick,
  onPointerDown,
}: {
  table: IFloorPlanTable;
  displayCoords: IGridPoint;
  isSelected: boolean;
  isDragging: boolean;
  hasPendingMove: boolean;
  editable: boolean;
  onClick: () => void;
  onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => void;
}) {
  const meta = getTableStatusMeta(table.status);
  const borderToken = isSelected ? 'primary.main' : hasPendingMove ? 'warning.main' : `${meta.paletteColor}.main`;

  return (
    <ButtonBase
      aria-label={`Mesa ${table.identifier}`}
      onClick={onClick}
      onPointerDown={onPointerDown}
      sx={{
        position: 'absolute',
        left: `${clampPercentage(displayCoords.gridX)}%`,
        top: `${clampPercentage(displayCoords.gridY)}%`,
        transform: 'translate(-50%, -50%)',
        minWidth: 68,
        minHeight: 60,
        px: 1.25,
        py: 0.75,
        borderRadius: 2,
        border: isSelected ? 3 : 2,
        borderStyle: hasPendingMove && !isSelected ? 'dashed' : 'solid',
        borderColor: borderToken,
        bgcolor: isSelected ? 'action.selected' : 'background.paper',
        boxShadow: isDragging || isSelected ? 4 : 1,
        flexDirection: 'column',
        alignItems: 'center',
        opacity: table.isActive ? 1 : 0.55,
        cursor: editable ? (isDragging ? 'grabbing' : 'grab') : 'pointer',
        touchAction: editable ? 'none' : 'auto',
        zIndex: isDragging ? 3 : 1,
      }}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 700, lineHeight: 1.1 }}>{table.identifier}</Typography>
      <Stack direction="row" spacing={0.3} alignItems="center" sx={{ color: 'text.secondary' }}>
        <PeopleOutlineIcon sx={{ fontSize: 13 }} />
        <Typography variant="caption">{table.capacity}</Typography>
      </Stack>
      {table.currentReservation && (
        <Typography variant="caption" noWrap sx={{ maxWidth: 96, fontWeight: 600, color: `${meta.paletteColor}.main` }}>
          {table.currentReservation.customerName}
        </Typography>
      )}
    </ButtonBase>
  );
}

function useCanvasDragController(
  editable: boolean,
  pendingPositions: Record<string, IGridPoint> | undefined,
  onSelectTable: (table: IFloorPlanTable) => void,
  onMoveTable?: (tableId: string, gridX: number, gridY: number) => void | Promise<unknown>
) {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<ActiveDragState | null>(null);
  const justDraggedRef = useRef(false);
  const [dragPreview, setDragPreview] = useState<{ tableId: string; coords: IGridPoint } | null>(null);

  const resolveCoords = (table: IFloorPlanTable): IGridPoint => {
    if (dragPreview?.tableId === table.id) return dragPreview.coords;
    return pendingPositions?.[table.id] ?? { gridX: table.gridX, gridY: table.gridY };
  };

  const handleTablePointerDown = (table: IFloorPlanTable, event: React.PointerEvent<HTMLButtonElement>) => {
    if (!editable || !onMoveTable) return;
    const base = resolveCoords(table);
    dragRef.current = {
      tableId: table.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      moved: false,
      gridX: base.gridX,
      gridY: base.gridY,
    };
  };

  const handleCanvasPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const active = dragRef.current;
    if (!editable || !active || !canvasRef.current) return;
    const dx = Math.abs(event.clientX - active.startClientX);
    const dy = Math.abs(event.clientY - active.startClientY);
    if (!active.moved && dx <= DRAG_THRESHOLD_PX && dy <= DRAG_THRESHOLD_PX) return;

    const coords = clientPointToGridCoords(event.clientX, event.clientY, canvasRef.current.getBoundingClientRect());
    dragRef.current = { ...active, moved: true, ...coords };
    setDragPreview({ tableId: active.tableId, coords });
  };

  const handleCanvasPointerUp = () => {
    const active = dragRef.current;
    dragRef.current = null;
    setDragPreview(null);
    if (!active || !active.moved) return;

    justDraggedRef.current = true;
    setTimeout(() => { justDraggedRef.current = false; }, 0);
    void onMoveTable?.(active.tableId, active.gridX, active.gridY);
  };

  const handleTableClick = (table: IFloorPlanTable) => {
    if (justDraggedRef.current) return;
    onSelectTable(table);
  };

  return {
    canvasRef, dragPreviewTableId: dragPreview?.tableId ?? null, resolveCoords,
    handleTablePointerDown, handleCanvasPointerMove, handleCanvasPointerUp, handleTableClick,
  };
}

export function FloorPlanCanvas2D({
  zones,
  activeZoneId,
  selectedTableId,
  onSelectZone,
  onSelectTable,
  editable = false,
  pendingPositions,
  onMoveTable,
}: FloorPlanCanvas2DProps) {
  const drag = useCanvasDragController(editable, pendingPositions, onSelectTable, onMoveTable);

  if (zones.length === 0) {
    return (
      <Alert severity="info">
        Este restaurante aún no tiene zonas ni mesas configuradas en su plano 2D.
      </Alert>
    );
  }

  const activeZone = zones.find((zone) => zone.id === activeZoneId) ?? zones[0];

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1.5} sx={{ mb: 2 }}>
        <Tabs value={activeZone.id} onChange={(_, value: string) => onSelectZone(value)} variant="scrollable" scrollButtons="auto">
          {zones.map((zone) => <Tab key={zone.id} value={zone.id} label={zone.name} />)}
        </Tabs>
        <TableStatusLegend />
      </Stack>

      <Box
        ref={drag.canvasRef}
        data-testid="floor-plan-canvas"
        onPointerMove={drag.handleCanvasPointerMove}
        onPointerUp={drag.handleCanvasPointerUp}
        onPointerCancel={drag.handleCanvasPointerUp}
        sx={{
          position: 'relative', height: 440, borderRadius: 2, border: 1,
          borderStyle: 'dashed', borderColor: 'divider', bgcolor: 'background.default', overflow: 'hidden',
        }}
      >
        {activeZone.tables.map((table) => (
          <TableNode2D
            key={table.id}
            table={table}
            displayCoords={drag.resolveCoords(table)}
            isSelected={table.id === selectedTableId}
            isDragging={drag.dragPreviewTableId === table.id}
            hasPendingMove={Boolean(pendingPositions?.[table.id])}
            editable={editable}
            onClick={() => drag.handleTableClick(table)}
            onPointerDown={(e) => drag.handleTablePointerDown(table, e)}
          />
        ))}
        {activeZone.tables.length === 0 && (
          <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
            <Typography variant="body2" color="text.secondary">
              No hay mesas ubicadas en {activeZone.name}. Añade la primera mesa para visualizarla aquí.
            </Typography>
          </Box>
        )}
      </Box>
    </Paper>
  );
}
