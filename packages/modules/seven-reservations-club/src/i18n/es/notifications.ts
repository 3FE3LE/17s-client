import type { CatalogShape } from '@17suit/i18n';
import type { notifications as en } from '../en/notifications';

export const notifications: CatalogShape<typeof en> = {
  bell: {
    label: 'Avisos',
    unread_one: 'Avisos, {{count}} sin leer',
    unread_other: 'Avisos, {{count}} sin leer',
  },
  panel: {
    title: 'Avisos',
    markAllRead: 'Marcar todo como leído',
    empty: 'Aún no tienes avisos. Aquí verás las novedades de tus reservas.',
    error: 'No pudimos cargar tus avisos.',
    retry: 'Reintentar',
    loadMore: 'Ver anteriores',
    seeAll: 'Todos los avisos y ajustes',
    unread: 'Sin leer',
  },
  types: {
    booking: {
      new: 'Nueva reserva en {{venueName}}',
      new_request: 'Nueva solicitud de reserva en {{venueName}}',
      cancelled_by_player: 'Un jugador canceló en {{venueName}}',
      confirmed: '{{venueName}} confirmó tu reserva',
      rejected: '{{venueName}} rechazó tu reserva',
      cancelled_by_venue: '{{venueName}} canceló tu reserva',
    },
    payee: {
      change_scheduled: 'Cambian los datos de pago de {{venueName}}',
      change_applied: 'Datos de pago nuevos activos en {{venueName}}',
      change_applied_first: 'Datos de pago agregados en {{venueName}}',
    },
    identity: {
      review_requested: 'Verificación de identidad pedida: {{legalName}}',
      approved: 'Tu identidad está verificada',
      rejected: 'No pudimos verificar tu identidad',
    },
  },
  detail: '{{pitchName}} · {{when}}',
  payeeDetail: {
    change_scheduled: 'Se aplican el {{when}}. ¿No fuiste tú? Revisa tus complejos ya.',
    change_applied: 'Los jugadores ya ven los datos nuevos.',
    change_applied_first: 'Los jugadores ya los ven. ¿No fuiste tú? Revisa tus complejos ya.',
  },
  identityDetail: {
    review_requested: 'Llámalo antes de 24 h. Abre la cola de revisión.',
    approved: 'Tus complejos pueden pedir anticipo cuando sus datos de pago estén a tu nombre.',
    rejected: 'Abre tu complejo para ver el motivo y pedirla de nuevo.',
  },
  page: {
    title: 'Avisos',
    preferencesTitle: 'Cómo te avisamos',
    preferencesHint:
      'Elige qué te llega al celular (push) o al correo. Todo queda siempre en esta lista, y los avisos de seguridad siempre llegan por correo.',
    typeLabels: {
      booking: {
        new: 'Reservas nuevas en mis complejos',
        cancelled_by_player: 'Un jugador cancela en mis complejos',
        confirmed: 'Mi reserva fue confirmada',
        rejected: 'Mi reserva fue rechazada',
        cancelled_by_venue: 'Un complejo cancela mi reserva',
      },
      payee: {
        change_scheduled: 'Cambio de datos de pago programado',
        change_applied: 'Datos de pago nuevos activos',
      },
      identity: {
        review_requested: 'Nuevas verificaciones de identidad (operadores)',
        approved: 'Mi identidad fue verificada',
        rejected: 'Mi verificación fue rechazada',
      },
    },
    channels: {
      push: 'Push',
      email: 'Correo',
    },
    save: 'Guardar preferencias',
    saving: 'Guardando…',
    locked: 'Siempre activo: aviso de seguridad',
    saved: 'Preferencias guardadas.',
    loadError: 'No pudimos cargar tus preferencias.',
  },
};
