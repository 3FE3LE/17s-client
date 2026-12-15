import { createI18n } from '@17suit/i18n';
import { sevenRcResources } from '@17suit/module-seven-reservations-club/i18n';
import { describe, expect, it } from 'vitest';
import { notificationHref, notificationText } from './notifications';
import type { Translate } from './seven-rc-format';

const tFor = (locale: 'es' | 'en') =>
  createI18n({ locale, resources: sevenRcResources }).getFixedT(
    locale,
    'notifications',
  ) as unknown as Translate;

const params = {
  venueId: 'v1',
  venueName: 'Cancha La 70',
  pitchName: 'Cancha 1',
  startAt: '2026-12-10T23:00:00.000Z',
  timezone: 'America/Bogota',
};

describe('notificationText', () => {
  it('builds the text from type and params, in the venue zone', () => {
    const es = notificationText({ type: 'booking.new', params }, tFor('es'), 'es');
    expect(es.title).toBe('Nueva reserva en Cancha La 70');
    // 23:00 UTC is 6:00 p. m. in Bogota, on Thursday 10.
    expect(es.detail).toMatch(/^Cancha 1 · jueves, 10 de diciembre · 6:00/);

    const en = notificationText({ type: 'booking.cancelled_by_venue', params }, tFor('en'), 'en');
    expect(en.title).toBe('Cancha La 70 cancelled your booking');
    expect(en.detail).toMatch(/^Cancha 1 · Thursday, December 10 · 6:00/);
  });

  it('survives missing or broken params', () => {
    const text = notificationText(
      { type: 'booking.rejected', params: { startAt: 'nope', pitchName: 'C2' } },
      tFor('es'),
      'es',
    );
    expect(text).toEqual({ title: ' rechazó tu reserva', detail: 'C2' });
  });
});

describe('payment-details notices', () => {
  it('say when the change applies, in the venue zone', () => {
    const text = notificationText(
      {
        type: 'payee.change_scheduled',
        params: {
          venueName: 'Cancha La 70',
          effectiveAt: '2026-12-12T15:00:00.000Z',
          timezone: 'America/Bogota',
          keyLast4: '4567',
        },
      },
      tFor('es'),
      'es',
    );
    expect(text.title).toBe('Cambian los datos de pago de Cancha La 70');
    // 15:00 UTC is 10:00 a. m. in Bogota.
    expect(text.detail).toMatch(/^Se aplican el sábado, 12 de diciembre · 10:00/);
    expect(text.detail).not.toContain('4567');
    expect(
      notificationText({ type: 'payee.change_applied', params: {} }, tFor('en'), 'en').detail,
    ).toBe('Players now see the new details.');
  });
});

describe('owner notice variants', () => {
  it('calls a pending booking a request', () => {
    const text = notificationText(
      { type: 'booking.new', params: { ...params, status: 'pending_confirmation' } },
      tFor('es'),
      'es',
    );
    expect(text.title).toBe('Nueva solicitud de reserva en Cancha La 70');
    expect(
      notificationText(
        { type: 'booking.new', params: { ...params, status: 'confirmed' } },
        tFor('es'),
        'es',
      ).title,
    ).toBe('Nueva reserva en Cancha La 70');
  });

  it("says a venue's first payment details were added, not changed", () => {
    const text = notificationText(
      { type: 'payee.change_applied', params: { venueName: 'Cancha La 70', first: 'true' } },
      tFor('es'),
      'es',
    );
    expect(text).toEqual({
      title: 'Datos de pago agregados en Cancha La 70',
      detail: 'Los jugadores ya los ven. ¿No fuiste tú? Revisa tus complejos ya.',
    });
  });
});

describe('notificationHref', () => {
  it('sends owner notices to /owner and player notices to /play', () => {
    expect(notificationHref({ type: 'booking.new' })).toBe('/owner');
    expect(notificationHref({ type: 'booking.cancelled_by_player' })).toBe('/owner');
    expect(notificationHref({ type: 'booking.confirmed' })).toBe('/play');
    expect(notificationHref({ type: 'booking.cancelled_by_venue' })).toBe('/play');
    expect(notificationHref({ type: 'payee.change_scheduled' })).toBe('/owner');
  });
});

describe('identity notices', () => {
  it('names the owner for operators and links to the admin queue', () => {
    const notice = {
      type: 'identity.review_requested' as const,
      params: { legalName: 'Ana Gómez', link: 'https://admin.17suit.com/identity' },
    };
    expect(notificationText(notice, tFor('es'), 'es').title).toBe(
      'Verificación de identidad pedida: Ana Gómez',
    );
    expect(notificationHref(notice)).toBe('https://admin.17suit.com/identity');
  });

  it('refuses a non-https link and sends owner decisions to /owner', () => {
    expect(
      notificationHref({
        type: 'identity.review_requested',
        params: { link: 'javascript:alert(1)' },
      }),
    ).toBe('/owner');
    expect(notificationHref({ type: 'identity.approved' })).toBe('/owner');
    expect(notificationText({ type: 'identity.rejected', params: {} }, tFor('en'), 'en')).toEqual({
      title: 'We could not verify your identity',
      detail: 'Open your venue to see why and ask again.',
    });
  });
});
