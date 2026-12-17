export const shell = {
  meta: {
    description:
      'Book courts by picking a free slot and get the venue confirmation, without WhatsApp chains.',
  },
  brand: {
    suite: '17Suit',
    product: 'Seven Reservations Club',
  },
  nav: {
    label: 'Account',
    bookCourts: 'Book courts',
    myVenues: 'My venues',
  },
  footer: {
    productTagline: 'Court bookings and scheduling for sports venues.',
    goToDashboard: 'Go to my dashboard',
    signIn: 'Sign in',
    signUp: 'Create account',
    signOut: 'Sign out',
  },
  home: {
    audiencePlayerTitle: 'If you play',
    audiencePlayerSteps: {
      step1: 'Search for the venue by name or address.',
      step2: 'Pick a court, a day and one of the free slots.',
      step3: 'Follow your booking until the venue confirms it.',
    },
    audienceOwnerTitle: 'If you run a venue',
    audienceOwnerSteps: {
      step1: 'Publish your courts with their opening hours.',
      step2: 'Confirm or reject each request from a single list.',
      step3: "Check today's schedule in your venue's time.",
    },
    previewTimeFormat: '{{hour}}:00 p.m.',
    previewCourt: 'Court 2 · Five-a-side',
    previewDay: 'Saturday · venue time',
    previewPending: 'pending confirmation',
    previewCaption:
      'Illustration: this is how you pick a slot. Taken ones appear crossed out and you can only choose from the free ones.',
    accountNav: 'Account',
    heroTitle: 'Pick the free slot and book your court.',
    heroBody:
      'Seven Reservations Club shows the available slots for each court. You pick the day and time, the venue confirms your booking and you see the status in one place, without WhatsApp message chains.',
    bookCourt: 'Book a court',
    publishVenue: 'Publish your venue for free',
    haveAccount: 'Already have an account?',
    signInLink: 'Sign in',
    howItWorks: 'How it works',
  },
} as const;
