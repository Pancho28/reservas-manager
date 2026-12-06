'use client';

import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Popover,
  Stack,
  SxProps,
  TextField,
  Theme,
  Typography,
} from '@mui/material';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import {
  buildMonthCalendarDays,
  formatIsoDateToDisplay,
  getTodayIsoDate,
  MONTH_NAMES_ES,
  parseDisplayDateToIso,
  WEEKDAY_HEADERS_ES,
} from '@/lib/date-utils';

interface DateFieldProps {
  label: string;
  value: string;
  onChange: (isoDate: string) => void;
  size?: 'small' | 'medium';
  fullWidth?: boolean;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

function resolveInitialViewMonth(isoValue: string): { year: number; month: number } {
  const source = isoValue && /^\d{4}-\d{2}-\d{2}/.test(isoValue) ? isoValue : getTodayIsoDate();
  const [y, m] = source.slice(0, 10).split('-').map((n) => Number.parseInt(n, 10));
  return { year: y, month: m - 1 };
}

function CalendarHeaderBar({
  year,
  month,
  onPrev,
  onNext,
}: {
  year: number;
  month: number;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
      <IconButton size="small" aria-label="Mes anterior" onClick={onPrev}>
        <ChevronLeftIcon fontSize="small" />
      </IconButton>
      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
        {MONTH_NAMES_ES[month]} {year}
      </Typography>
      <IconButton size="small" aria-label="Mes siguiente" onClick={onNext}>
        <ChevronRightIcon fontSize="small" />
      </IconButton>
    </Stack>
  );
}

function CalendarPopover({
  anchorEl,
  value,
  onClose,
  onSelectIso,
}: {
  anchorEl: HTMLElement | null;
  value: string;
  onClose: () => void;
  onSelectIso: (iso: string) => void;
}) {
  const [view, setView] = useState(() => resolveInitialViewMonth(value));

  useEffect(() => {
    if (anchorEl) setView(resolveInitialViewMonth(value));
  }, [anchorEl, value]);

  const shiftMonth = (delta: number) => {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  };

  const days = buildMonthCalendarDays(view.year, view.month);

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
    >
      <Box sx={{ p: 2, width: 296 }}>
        <CalendarHeaderBar year={view.year} month={view.month} onPrev={() => shiftMonth(-1)} onNext={() => shiftMonth(1)} />
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, textAlign: 'center', mb: 0.5 }}>
          {WEEKDAY_HEADERS_ES.map((day) => (
            <Typography key={day} variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>{day}</Typography>
          ))}
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
          {days.map((cell) => (
            <Button
              key={cell.iso}
              size="small"
              aria-label={cell.ariaLabel}
              variant={cell.iso === value ? 'contained' : 'text'}
              color={cell.iso === value ? 'primary' : 'inherit'}
              onClick={() => { onSelectIso(cell.iso); onClose(); }}
              sx={{ minWidth: 0, p: 0.5, opacity: cell.inCurrentMonth ? 1 : 0.4 }}
            >
              {cell.dayNumber}
            </Button>
          ))}
        </Box>
        <Box sx={{ mt: 1, display: 'flex', justifyContent: 'flex-end' }}>
          <Button size="small" onClick={() => { onSelectIso(getTodayIsoDate()); onClose(); }}>Hoy</Button>
        </Box>
      </Box>
    </Popover>
  );
}

export function DateField({
  label,
  value,
  onChange,
  size = 'medium',
  fullWidth = false,
  disabled = false,
  sx,
}: DateFieldProps) {
  const [textValue, setTextValue] = useState(() => formatIsoDateToDisplay(value));
  const [formatError, setFormatError] = useState(false);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setTextValue(formatIsoDateToDisplay(value));
    setFormatError(false);
  }, [value]);

  const handleTextChange = (raw: string) => {
    setTextValue(raw);
    if (raw.trim() === '') {
      setFormatError(false);
      onChange('');
      return;
    }
    const parsedIso = parseDisplayDateToIso(raw);
    if (parsedIso) {
      setFormatError(false);
      onChange(parsedIso);
      return;
    }
    setFormatError(raw.trim().length >= 10);
  };

  return (
    <>
      <TextField
        label={label}
        type="text"
        size={size}
        fullWidth={fullWidth}
        disabled={disabled}
        placeholder="dd/mm/yyyy"
        value={textValue}
        onChange={(e) => handleTextChange(e.target.value)}
        inputProps={{ inputMode: 'numeric', maxLength: 10 }}
        error={formatError}
        helperText={formatError ? 'Usa el formato dd/mm/yyyy' : undefined}
        InputLabelProps={{ shrink: true }}
        sx={sx}
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                size="small"
                edge="end"
                disabled={disabled}
                aria-label={`Abrir calendario de ${label}`}
                onClick={(e) => setAnchorEl(e.currentTarget)}
              >
                <CalendarTodayIcon fontSize="small" />
              </IconButton>
            </InputAdornment>
          ),
        }}
      />
      <CalendarPopover
        anchorEl={anchorEl}
        value={value}
        onClose={() => setAnchorEl(null)}
        onSelectIso={onChange}
      />
    </>
  );
}
