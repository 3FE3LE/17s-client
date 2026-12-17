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
      new_request: 'New booking request at {{venueName}}',
      cancelled_by_player: 'A player cancelled at {{venueName}}',
      confirmed: '{{venueName}} confirmed your booking',
      rejected: '{{venueName}} declined your booking',
      cancelled_by_venue: '{{venueName}} cancelled your booking',
    },
    payee: {
      change_scheduled: 'Payment details are changing at {{venueName}}',
      change_applied: 'New payment details are active at {{venueName}}',
      change_applied_first: 'Payment details added at {{venueName}}',
    },
    identity: {
      review_requested: 'Identity review requested: {{legalName}}',
      approved: 'Your identity is verified',
      rejected: 'We could not verify your identity',
    },
  },
  detail: '{{pitchName}} · {{when}}',
  payeeDetail: {
    change_scheduled: 'They apply on {{when}}. Not you? Review your venues now.',
    change_applied: 'Players now see the new details.',
    change_applied_first: "Players see them now. Wasn't you? Check your venues now.",
  },
  identityDetail: {
    review_requested: 'Call them within 24 h. Open the review queue.',
    approved: 'Your venues can ask for deposits once their payment details are in your name.',
    rejected: 'Open your venue to see why and ask again.',
  },
  page: {
    title: 'Notifications',
    preferencesTitle: 'How we notify you',
    preferencesHint:
      'Choose what reaches your phone (push) or your inbox (email). Everything always stays in this list, and security notices always go out by email.',
    typeLabels: {
      booking: {
        new: 'New bookings at my venues',
        cancelled_by_player: 'A player cancels at my venues',
        confirmed: 'My booking is confirmed',
        rejected: 'My booking is declined',
        cancelled_by_venue: 'A venue cancels my booking',
      },
      payee: {
        change_scheduled: 'Payment details change scheduled',
        change_applied: 'New payment details active',
      },
      identity: {
        review_requested: 'New identity reviews (operators)',
        approved: 'My identity is verified',
        rejected: 'My identity review is declined',
      },
    },
    channels: {
      push: 'Push',
      email: 'Email',
    },
    save: 'Save preferences',
    saving: 'Saving…',
    locked: 'Always on: security notice',
    saved: 'Preferences saved.',
    loadError: 'Could not load your preferences.',
  },
} as const;
