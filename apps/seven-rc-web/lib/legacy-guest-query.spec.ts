import { describe, expect, it } from 'vitest';
import { legacyQueryRedirect } from './legacy-guest-query';

describe('legacyQueryRedirect', () => {
  it('leaves current English links alone', () => {
    expect(legacyQueryRedirect('club', {})).toBeNull();
    expect(legacyQueryRedirect('club', { date: '2026-11-22', slot: 'p1|x' })).toBeNull();
  });

  it('renames the Spanish params of links shared before the rename', () => {
    expect(
      legacyQueryRedirect('la 70', {
        fecha: '2026-11-22',
        turno: 'p1|2026-11-22T23:00:00.000Z',
        conflicto: '1',
        condiciones: '1',
        utm_source: 'whatsapp',
      }),
    ).toBe(
      '/c/la%2070?date=2026-11-22&slot=p1%7C2026-11-22T23%3A00%3A00.000Z&conflict=1&conditions=1&utm_source=whatsapp',
    );
  });

  it('keeps an English value when both names are present and takes the first of repeats', () => {
    expect(legacyQueryRedirect('club', { date: '2026-11-23', fecha: ['2026-11-22', 'x'] })).toBe(
      '/c/club?date=2026-11-23',
    );
  });
});
