import type { CatalogShape } from '../../types';
import type { errors as en } from '../en/errors';

export const errors: CatalogShape<typeof en> = {
  unknown: 'Algo salió mal. Inténtalo de nuevo.',
  network: 'No se pudo contactar al servidor. Revisa tu conexión.',
  unauthorized: 'Tu sesión expiró. Inicia sesión de nuevo.',
  badRequest: 'La solicitud no es válida.',
  validation: 'Algunos campos no son válidos. Revísalos e inténtalo de nuevo.',
  forbidden: 'No tienes permiso para hacer eso.',
  notFound: 'No encontramos lo que pediste.',
  conflict: 'Esa acción choca con el estado actual. Actualiza e inténtalo de nuevo.',
  rateLimited: 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.',
  slugRequired: 'Elige un enlace público antes de publicar.',
  slugTaken: 'Ese enlace ya está en uso. Prueba con otro.',
  venueNotReady: 'Completa la configuración del complejo antes de publicarlo.',
  venueNotFound: 'Ese complejo ya no existe. Actualiza la página.',
  pitchNotFound: 'Esa cancha ya no existe. Actualiza la página.',
  pitchInactive: 'Esa cancha está inactiva y no recibe reservas nuevas.',
  reservationNotFound: 'Esa reserva ya no existe. Actualiza la página.',
  seriesNotFound: 'Esa reserva recurrente ya no existe.',
  blockNotFound: 'Ese bloqueo ya no existe. Actualiza la página.',
  notVenueOwner: 'Solo el dueño del complejo puede hacer esto.',
  notReservationOwner: 'Solo quien hizo la reserva puede hacer esto.',
  reservationAccessDenied: 'No puedes ver esta reserva.',
  invalidField: 'Revisa este campo.',
  duplicateOpeningDay: 'Cada día de la semana solo puede aparecer una vez en el horario.',
  invalidTimeRange: 'La hora final debe ser posterior a la inicial.',
  outsideBookingWindow: 'Esa fecha está fuera del periodo en que el complejo recibe reservas.',
  reservationNotPending: 'Esta solicitud ya fue atendida. La lista se actualizó.',
  reservationNotConfirmed:
    'Solo una reserva confirmada se puede cerrar así. La lista se actualizó.',
  reservationNotCancellable: 'Esta reserva ya no se puede cancelar.',
  holdExpired:
    'El tiempo para pagar el anticipo venció y el horario se liberó. Pide al jugador que reserve de nuevo.',
  paymentNotAllowed:
    'Esta reserva ya no admite pagos. Si devolviste dinero, regístralo como devolución.',
  refundExceedsPaid: 'La devolución supera lo que se ha pagado.',
  reservationNotStarted:
    'Aún es pronto para esta acción. Inténtalo más cerca de la hora del turno.',
  reservationAlreadyEnded: 'El turno ya terminó, así que ya no se puede registrar la llegada.',
  noOccurrenceBooked: 'No se pudo reservar ninguna de las fechas. Elige otras fechas u horarios.',
  invalidDateRange: 'La fecha final debe ser igual o posterior a la inicial.',
  dateRangeTooLong: 'El rango de fechas no puede superar {{maxDays}} días.',
  cancellationWindowPassed:
    'Solo se puede cancelar hasta {{hours}} h antes del inicio. Escribe al complejo si no puedes asistir.',
  slotNotAligned:
    'Ese horario ya no coincide con los turnos de la cancha. Vuelve a elegir un horario.',
  slotAlreadyStarted: 'Ese horario ya empezó. Elige uno más tarde.',
  slotBlocked: 'El complejo bloqueó ese horario. Elige otro de la lista.',
  slotUnavailable: 'Otra persona acaba de reservar ese horario. Elige otro de la lista.',
  occurrencesAmbiguous: 'Elige un número de semanas o una fecha final, no ambos.',
  tooManySlots: 'Una reserva puede incluir hasta {{max}} turnos seguidos.',
  tooManyOccurrences: 'Una reserva recurrente puede tener como máximo {{max}} fechas.',
  untilBeforeFirst: 'La fecha final es anterior a la primera fecha de la reserva.',
  blockOverlapsReservations:
    'Ese bloqueo se cruza con reservas activas. Cancélalas primero o cambia el horario.',
  depositRequiresVerification:
    'El anticipo se activa cuando verifiquemos tu identidad. Por ahora déjalo en 0.',
  payeeUnchanged: 'Esos datos de pago ya son los vigentes.',
  payeeChangeInProgress: 'Se guardó otro cambio al mismo tiempo. Actualiza y revísalo.',
  identityAlreadyVerified: 'Tu identidad ya está verificada.',
  identityReviewPending: 'Ya tienes una solicitud en espera. Te llamaremos pronto.',
  identityReviewNotFound: 'No hay ninguna solicitud para cancelar.',
  identityReviewNotPending: 'Esta solicitud ya se decidió o se canceló.',
  notOperator: 'Solo un operador puede hacer esto.',
  payeeNotFound: 'Este complejo no tiene datos de pago activos.',
  payeeChangeNotFound: 'Ya no hay un cambio pendiente. Actualiza la página.',
  venueBookingCapReached:
    'Este complejo no recibe más reservas online por ahora. Contáctalo para reservar.',
  policyChanged:
    'El complejo cambió sus condiciones mientras reservabas. Revísalas e inténtalo de nuevo.',
  phoneBlocked: 'Ese teléfono no puede reservar en línea en este complejo. Contacta al complejo.',
  activeReservationLimit:
    'Este teléfono ya tiene el máximo de {{max}} reservas por venir. Espera a que se juegue una o cancélala.',
  blockedPhoneNotFound: 'Ese teléfono bloqueado ya no existe.',
  depositOutcomeRequired: 'Elige qué pasa con el anticipo.',
  refundDecisionRequired: 'Elige si se devuelve el dinero ya pagado.',
};
