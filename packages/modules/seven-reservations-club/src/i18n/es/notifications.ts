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
      cancelled_by_player: 'Un jugador canceló en {{venueName}}',
      confirmed: '{{venueName}} confirmó tu reserva',
      rejected: '{{venueName}} rechazó tu reserva',
      cancelled_by_venue: '{{venueName}} canceló tu reserva',
    },
  },
  detail: '{{pitchName}} · {{when}}',
  page: {
    title: 'Avisos',
    preferencesTitle: 'Avisos en el celular',
    preferencesHint:
      'Elige qué te llega al celular como notificación push. Todo queda siempre en esta lista.',
    typeLabels: {
      booking: {
        new: 'Reservas nuevas en mis complejos',
        cancelled_by_player: 'Un jugador cancela en mis complejos',
        confirmed: 'Mi reserva fue confirmada',
        rejected: 'Mi reserva fue rechazada',
        cancelled_by_venue: 'Un complejo cancela mi reserva',
      },
    },
    channels: {
      push: 'Push',
    },
    save: 'Guardar preferencias',
    saving: 'Guardando…',
    saved: 'Preferencias guardadas.',
    loadError: 'No pudimos cargar tus preferencias.',
  },
};
