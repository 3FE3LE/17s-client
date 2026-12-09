/** Notification center (workspace#126). Types mirror the server's NotificationType. */
export const notifications = {
  bell: {
    label: 'Notifications',
    unread_one: 'Notifications, {{count}} unread',
    unread_other: 'Notifications, {{count}} unread',
  },
  panel: {
    title: 'Notifications',
    markAllRead: 'Mark all as read',
    empty: 'No notifications yet. Booking updates will show up here.',
    error: 'Could not load your notifications.',
    retry: 'Try again',
    loadMore: 'Show older',
    seeAll: 'All notifications and settings',
    unread: 'Unread',
  },
  types: {
    booking: {
      new: 'New booking at {{venueName}}',
      cancelled_by_player: 'A player cancelled at {{venueName}}',
      confirmed: '{{venueName}} confirmed your booking',
      rejected: '{{venueName}} declined your booking',
      cancelled_by_venue: '{{venueName}} cancelled your booking',
    },
  },
  detail: '{{pitchName}} · {{when}}',
  page: {
    title: 'Notifications',
    preferencesTitle: 'Phone notifications',
    preferencesHint:
      'Choose what reaches your phone as a push notification. Everything always stays in this list.',
    typeLabels: {
      booking: {
        new: 'New bookings at my venues',
        cancelled_by_player: 'A player cancels at my venues',
        confirmed: 'My booking is confirmed',
        rejected: 'My booking is declined',
        cancelled_by_venue: 'A venue cancels my booking',
      },
    },
    channels: {
      push: 'Push',
    },
    save: 'Save preferences',
    saving: 'Saving…',
    saved: 'Preferences saved.',
    loadError: 'Could not load your preferences.',
  },
} as const;
