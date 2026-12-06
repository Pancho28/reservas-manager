'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import RemoveIcon from '@mui/icons-material/Remove';
import {
  createReservationSchema,
  IAvailabilityShift,
  ICreateReservationResponse,
  reservationGuestSchema,
} from '@reservas/shared';
import { useSnackbar } from 'notistack';
import { DateField } from '@/components/common/DateField';
import { useAuth } from '@/context/AuthContext';
import { useRestaurantAvailability } from '@/hooks/useMarketplace';
import { useCreateReservation } from '@/hooks/useReservations';
import { formatIsoDateToDisplay, getTodayIsoDate } from '@/lib/date-utils';
import { extractErrorMessage } from '@/lib/reservation-status';

interface AvailabilityCheckerProps {
  restaurantId: string;
  slug: string;
  maxPaxPerSlot: number;
  preferredZoneName?: string | null;
}

interface GuestFormValues {
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  notes: string;
}

type GuestFieldErrors = Partial<Record<keyof GuestFormValues, string>>;

const INITIAL_GUEST_VALUES: GuestFormValues = {
  guestName: '',
  guestEmail: '',
  guestPhone: '',
  notes: '',
};

function getTodayDateString(): string {
  return getTodayIsoDate();
}

function ShiftSlotList({
  shift,
  selectedSlot,
  onSelectSlot,
}: {
  shift: IAvailabilityShift;
  selectedSlot: string | null;
  onSelectSlot: (time: string) => void;
}) {
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
        Turno: {shift.shiftName}
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {shift.slots.map((slot) => {
          const isSelected = selectedSlot === slot.time;
          return (
            <Button
              key={`${shift.shiftName}-${slot.time}`}
              variant={isSelected ? 'contained' : 'outlined'}
              color={slot.available ? 'primary' : 'inherit'}
              disabled={!slot.available}
              onClick={() => onSelectSlot(slot.time)}
              sx={{ minWidth: 110, flexDirection: 'column', py: 0.75 }}
            >
              <Typography component="span" variant="subtitle2" sx={{ fontWeight: 700 }}>
                {slot.time.slice(0, 5)}
              </Typography>
              <Typography
                component="span"
                variant="caption"
                sx={{ color: isSelected ? 'inherit' : 'text.secondary' }}
              >
                {slot.available ? `${slot.remainingPax} cupos` : 'Agotado'}
              </Typography>
            </Button>
          );
        })}
      </Stack>
    </Box>
  );
}

function PartySizeStepper({
  partySize,
  maxSelectablePax,
  onPartySizeChange,
}: {
  partySize: number;
  maxSelectablePax: number;
  onPartySizeChange: (nextParty: number) => void;
}) {
  return (
    <Box sx={{ width: '100%' }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, fontWeight: 600 }}>
        Personas
      </Typography>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{
          px: 1.5,
          minHeight: 56,
          borderRadius: 1.5,
          border: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <IconButton
          aria-label="Disminuir comensales"
          size="small"
          disabled={partySize <= 1}
          onClick={() => onPartySizeChange(Math.max(1, partySize - 1))}
        >
          <RemoveIcon fontSize="small" />
        </IconButton>
        <Typography
          component="output"
          aria-label="Comensales"
          variant="h6"
          sx={{ flexGrow: 1, textAlign: 'center', fontWeight: 700, userSelect: 'none' }}
        >
          {partySize}
        </Typography>
        <IconButton
          aria-label="Aumentar comensales"
          size="small"
          disabled={partySize >= maxSelectablePax}
          onClick={() => onPartySizeChange(Math.min(maxSelectablePax, partySize + 1))}
        >
          <AddIcon fontSize="small" />
        </IconButton>
      </Stack>
    </Box>
  );
}

function AvailabilityFilterBar({
  date,
  partySize,
  maxPaxPerSlot,
  onDateChange,
  onPartySizeChange,
}: {
  date: string;
  partySize: number;
  maxPaxPerSlot: number;
  onDateChange: (nextDate: string) => void;
  onPartySizeChange: (nextParty: number) => void;
}) {
  const maxSelectablePax = Math.min(Math.max(maxPaxPerSlot, 1), 12);

  return (
    <Box
      sx={{
        p: 2,
        mb: 3,
        borderRadius: 2,
        bgcolor: 'action.hover',
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
        1. Elige fecha y personas
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="flex-end">
        <DateField
          label="Fecha"
          value={date}
          onChange={onDateChange}
          fullWidth
        />
        <PartySizeStepper
          partySize={partySize}
          maxSelectablePax={maxSelectablePax}
          onPartySizeChange={onPartySizeChange}
        />
      </Stack>
    </Box>
  );
}

function GuestFieldsGroup({
  values,
  fieldErrors,
  onChange,
}: {
  values: GuestFormValues;
  fieldErrors: GuestFieldErrors;
  onChange: (field: keyof GuestFormValues, value: string) => void;
}) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
      <TextField
        label="Nombre completo"
        placeholder="Ej. Carlos Mendoza"
        value={values.guestName}
        onChange={(e) => onChange('guestName', e.target.value)}
        error={Boolean(fieldErrors.guestName)}
        helperText={fieldErrors.guestName || 'Nombre y apellido'}
        required
        fullWidth
      />
      <TextField
        label="Correo electrónico"
        type="email"
        placeholder="ejemplo@correo.com"
        inputProps={{ inputMode: 'email' }}
        value={values.guestEmail}
        onChange={(e) => onChange('guestEmail', e.target.value)}
        error={Boolean(fieldErrors.guestEmail)}
        helperText={fieldErrors.guestEmail || 'Enviaremos tu confirmación aquí'}
        required
        fullWidth
      />
      <TextField
        label="Teléfono"
        type="tel"
        placeholder="+58 412 1234567"
        inputProps={{ inputMode: 'tel', maxLength: 30 }}
        value={values.guestPhone}
        onChange={(e) => onChange('guestPhone', e.target.value)}
        error={Boolean(fieldErrors.guestPhone)}
        helperText={fieldErrors.guestPhone || 'Solo números y prefijo (mín. 6 dígitos)'}
        required
        fullWidth
      />
    </Stack>
  );
}

function ReservationConfirmedCard({
  reservation,
  onReset,
}: {
  reservation: ICreateReservationResponse;
  onReset: () => void;
}) {
  return (
    <Box
      sx={{
        mt: 3,
        p: 2.5,
        borderRadius: 2,
        border: 1,
        borderColor: 'success.main',
        bgcolor: 'background.default',
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <CheckCircleOutlineIcon color="success" />
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Reserva Confirmada
        </Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Tu mesa para {reservation.partySize}{' '}
        {reservation.partySize === 1 ? 'persona' : 'personas'} quedó registrada el{' '}
        <strong>{formatIsoDateToDisplay(reservation.reservationDate)}</strong> a las{' '}
        <strong>{reservation.startTime.slice(0, 5)}</strong>.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <Button
          component={Link}
          href={`/reservas/gestionar/${reservation.manageToken}`}
          variant="contained"
          color="primary"
        >
          Gestionar o cancelar reserva
        </Button>
        <Button variant="outlined" onClick={onReset}>
          Realizar otra reserva
        </Button>
      </Stack>
    </Box>
  );
}

function buildFinalNotes(trimmedNotes: string, preferredZoneName?: string | null): string | undefined {
  if (!preferredZoneName) return trimmedNotes || undefined;
  const zoneTag = `Ambiente preferido: ${preferredZoneName}`;
  if (trimmedNotes.includes(zoneTag)) return trimmedNotes;
  return trimmedNotes ? `${zoneTag}. ${trimmedNotes}` : zoneTag;
}

const GUEST_FIELD_MAP: Record<string, keyof GuestFormValues> = {
  fullName: 'guestName',
  email: 'guestEmail',
  phone: 'guestPhone',
  guestName: 'guestName',
  guestEmail: 'guestEmail',
  guestPhone: 'guestPhone',
  notes: 'notes',
};

function mapIssuesToGuestFieldErrors(
  issues: ReadonlyArray<{ path: (string | number)[]; message: string }>
): GuestFieldErrors {
  const mapped: GuestFieldErrors = {};
  for (const issue of issues) {
    const key = GUEST_FIELD_MAP[String(issue.path[0] ?? '')];
    if (key && !mapped[key]) mapped[key] = issue.message;
  }
  return mapped;
}

function buildValidatedPayload(
  restaurantId: string,
  date: string,
  selectedSlot: string,
  partySize: number,
  isAuthenticated: boolean,
  formValues: GuestFormValues,
  preferredZoneName?: string | null
): {
  payload?: ReturnType<typeof createReservationSchema.parse>;
  error?: string;
  fieldErrors?: GuestFieldErrors;
} {
  if (!isAuthenticated) {
    const guestCheck = reservationGuestSchema.safeParse({
      fullName: formValues.guestName,
      email: formValues.guestEmail,
      phone: formValues.guestPhone,
    });
    if (!guestCheck.success) {
      return {
        error: guestCheck.error.issues[0]?.message ?? 'Verifica tus datos de contacto',
        fieldErrors: mapIssuesToGuestFieldErrors(guestCheck.error.issues),
      };
    }
  }

  const finalNotes = buildFinalNotes(formValues.notes.trim(), preferredZoneName);
  const parsed = createReservationSchema.safeParse({
    restaurantId,
    reservationDate: date,
    startTime: selectedSlot,
    partySize,
    ...(finalNotes ? { notes: finalNotes } : {}),
    ...(!isAuthenticated
      ? {
        guestName: formValues.guestName.trim(),
        guestEmail: formValues.guestEmail.trim(),
        guestPhone: formValues.guestPhone.trim(),
      }
      : {}),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? 'Datos de reserva inválidos',
      fieldErrors: mapIssuesToGuestFieldErrors(parsed.error.issues),
    };
  }
  return { payload: parsed.data };
}

function BookingConfirmationForm({
  selectedSlot,
  partySize,
  preferredZoneName,
  isAuthenticated,
  userLabel,
  formValues,
  fieldErrors,
  isPending,
  onFieldChange,
  onSubmit,
}: {
  selectedSlot: string;
  partySize: number;
  preferredZoneName?: string | null;
  isAuthenticated: boolean;
  userLabel: string | null;
  formValues: GuestFormValues;
  fieldErrors: GuestFieldErrors;
  isPending: boolean;
  onFieldChange: (field: keyof GuestFormValues, value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  return (
    <Box component="form" onSubmit={onSubmit} noValidate sx={{ mt: 3 }}>
      <Divider sx={{ mb: 2.5 }} />
      <Alert severity="info" sx={{ mb: 2 }}>
        Horario seleccionado: {selectedSlot.slice(0, 5)} para {partySize}{' '}
        {partySize === 1 ? 'persona' : 'personas'}.
        {userLabel ? ` Reservando como ${userLabel}.` : ''}
      </Alert>
      {preferredZoneName && (
        <Box sx={{ mb: 2 }}>
          <Chip
            label={`Ambiente preferido: ${preferredZoneName}`}
            color="secondary"
            size="small"
            variant="outlined"
          />
        </Box>
      )}
      <Stack spacing={2}>
        {!isAuthenticated && (
          <GuestFieldsGroup values={formValues} fieldErrors={fieldErrors} onChange={onFieldChange} />
        )}
        <TextField
          label="Notas o solicitudes especiales (opcional)"
          value={formValues.notes}
          onChange={(e) => onFieldChange('notes', e.target.value)}
          inputProps={{ maxLength: 500 }}
          error={Boolean(fieldErrors.notes)}
          helperText={fieldErrors.notes || `${formValues.notes.length}/500 caracteres`}
          multiline
          minRows={2}
          fullWidth
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button type="submit" variant="contained" size="large" disabled={isPending}>
            {isPending ? 'Confirmando...' : 'Confirmar Reserva'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

function AvailabilitySlotsSection({
  isLoading,
  isError,
  shifts,
  selectedSlot,
  onSelectSlot,
}: {
  isLoading: boolean;
  isError: boolean;
  shifts: IAvailabilityShift[];
  selectedSlot: string | null;
  onSelectSlot: (time: string) => void;
}) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }
  if (isError) {
    return <Alert severity="error">No se pudo consultar la disponibilidad para esta fecha.</Alert>;
  }
  if (shifts.length === 0) {
    return (
      <Alert severity="info">
        El restaurante no tiene turnos abiertos para la fecha seleccionada.
      </Alert>
    );
  }
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
        2. Selecciona un horario disponible
      </Typography>
      <Stack spacing={2.5}>
        {shifts.map((shift) => (
          <ShiftSlotList
            key={shift.shiftName}
            shift={shift}
            selectedSlot={selectedSlot}
            onSelectSlot={onSelectSlot}
          />
        ))}
      </Stack>
    </Box>
  );
}

function useBookingController(
  restaurantId: string,
  date: string,
  partySize: number,
  preferredZoneName?: string | null
) {
  const { user, isAuthenticated } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const createReservation = useCreateReservation();
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<GuestFormValues>(INITIAL_GUEST_VALUES);
  const [fieldErrors, setFieldErrors] = useState<GuestFieldErrors>({});
  const [confirmed, setConfirmed] = useState<ICreateReservationResponse | null>(null);

  const submitBooking = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedSlot) return;
    const result = buildValidatedPayload(
      restaurantId,
      date,
      selectedSlot,
      partySize,
      isAuthenticated,
      formValues,
      preferredZoneName
    );
    if (result.error || !result.payload) {
      setFieldErrors(result.fieldErrors ?? {});
      enqueueSnackbar(result.error ?? 'Verifica los datos de la reserva', { variant: 'warning' });
      return;
    }
    try {
      const response = await createReservation.mutateAsync(result.payload);
      setConfirmed(response);
      setFieldErrors({});
      enqueueSnackbar('¡Reserva confirmada!', { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(extractErrorMessage(error, 'No se pudo confirmar tu reserva'), { variant: 'error' });
    }
  };

  return {
    isAuthenticated,
    userLabel: isAuthenticated && user ? `${user.fullName} (${user.email})` : null,
    selectedSlot,
    formValues,
    fieldErrors,
    confirmed,
    isPending: createReservation.isPending,
    selectSlot: (slot: string | null) => {
      setSelectedSlot(slot);
      setConfirmed(null);
      setFieldErrors({});
    },
    updateField: (field: keyof GuestFormValues, value: string) => {
      setFormValues((prev) => ({ ...prev, [field]: value }));
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    },
    resetBooking: () => {
      setConfirmed(null);
      setSelectedSlot(null);
      setFormValues(INITIAL_GUEST_VALUES);
      setFieldErrors({});
    },
    submitBooking,
  };
}

export function AvailabilityChecker({
  restaurantId,
  slug,
  maxPaxPerSlot,
  preferredZoneName,
}: AvailabilityCheckerProps) {
  const [date, setDate] = useState<string>(getTodayDateString);
  const [partySize, setPartySize] = useState<number>(2);
  const { data, isLoading, isError } = useRestaurantAvailability(slug, date, partySize);
  const booking = useBookingController(restaurantId, date, partySize, preferredZoneName);

  return (
    <Card variant="outlined" sx={{ borderRadius: 2, mt: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2.5 }}>
          <EventAvailableIcon color="primary" />
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Consultar Disponibilidad
          </Typography>
        </Stack>
        <AvailabilityFilterBar
          date={date}
          partySize={partySize}
          maxPaxPerSlot={maxPaxPerSlot}
          onDateChange={(next) => {
            setDate(next);
            booking.selectSlot(null);
          }}
          onPartySizeChange={(next) => {
            setPartySize(next);
            booking.selectSlot(null);
          }}
        />
        <AvailabilitySlotsSection
          isLoading={isLoading}
          isError={isError}
          shifts={data?.shifts ?? []}
          selectedSlot={booking.selectedSlot}
          onSelectSlot={booking.selectSlot}
        />
        {booking.confirmed && (
          <ReservationConfirmedCard reservation={booking.confirmed} onReset={booking.resetBooking} />
        )}
        {!booking.confirmed && booking.selectedSlot && (
          <BookingConfirmationForm
            selectedSlot={booking.selectedSlot}
            partySize={partySize}
            preferredZoneName={preferredZoneName}
            isAuthenticated={booking.isAuthenticated}
            userLabel={booking.userLabel}
            formValues={booking.formValues}
            fieldErrors={booking.fieldErrors}
            isPending={booking.isPending}
            onFieldChange={booking.updateField}
            onSubmit={booking.submitBooking}
          />
        )}
      </CardContent>
    </Card>
  );
}
