import { describe, expect, it } from 'vitest';
import { asDepositPolicy, defaultLateCancelDecision, policySummaryLines } from './deposit-policy';
import { tEn, tEs } from './test-translate';

describe('deposit policy copy', () => {
  it('summarizes the window and both deposit rules', () => {
    expect(
      policySummaryLines(
        {
          cancellationWindowHours: 24,
          lateCancelDeposit: 'retain',
          noShowDeposit: 'owner_decides',
        },
        tEs,
      ),
    ).toEqual([
      'Puedes cancelar en línea hasta 24 horas antes del turno.',
      'Si cancelas tarde: el complejo conserva el anticipo.',
      'Si no llegas y no avisas: el complejo decide qué pasa con el anticipo.',
    ]);
  });

  it('uses the singular hour and the no-window wording', () => {
    expect(
      policySummaryLines(
        {
          cancellationWindowHours: 1,
          lateCancelDeposit: 'refund',
          noShowDeposit: 'refund',
        },
        tEs,
      )[0],
    ).toBe('Puedes cancelar en línea hasta 1 hora antes del turno.');
    expect(
      policySummaryLines(
        {
          cancellationWindowHours: 0,
          lateCancelDeposit: 'refund',
          noShowDeposit: 'refund',
        },
        tEs,
      )[0],
    ).toBe('Puedes cancelar en línea hasta el inicio del turno.');
  });

  it('follows the translator locale', () => {
    expect(
      policySummaryLines(
        { cancellationWindowHours: 2, lateCancelDeposit: 'retain', noShowDeposit: 'refund' },
        tEn,
      ),
    ).toEqual([
      'You can cancel online up to 2 hours before the slot.',
      'If you cancel late: the venue keeps the deposit.',
      "If you don't show up and don't tell us: the deposit is refunded.",
    ]);
  });

  it('reads unknown values as owner decides', () => {
    expect(asDepositPolicy('refund')).toBe('refund');
    expect(asDepositPolicy('weird')).toBe('owner_decides');
  });
});

describe('defaultLateCancelDecision', () => {
  const NOW = Date.parse('2026-10-05T15:00:00.000Z');
  const reservation = (hoursToStart: number, lateCancelDeposit: string) => ({
    startAt: new Date(NOW + hoursToStart * 3_600_000).toISOString(),
    policySnapshot: { cancellationWindowHours: 24, lateCancelDeposit },
  });

  it('follows the late-cancel policy only after the window', () => {
    expect(defaultLateCancelDecision(reservation(10, 'refund'), NOW)).toBe('refund');
    expect(defaultLateCancelDecision(reservation(10, 'retain'), NOW)).toBe('none_due');
    expect(defaultLateCancelDecision(reservation(10, 'owner_decides'), NOW)).toBe('');
  });

  it('leaves an on-time cancel to the owner', () => {
    expect(defaultLateCancelDecision(reservation(48, 'retain'), NOW)).toBe('');
  });
});
