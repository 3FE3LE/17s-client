// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const identityQuery = vi.hoisted(() => vi.fn());
const payeesQuery = vi.hoisted(() => vi.fn());
vi.mock('@/lib/owner-queries', () => ({
  useMyIdentityQuery: () => identityQuery() as unknown,
  useVenuePayeesQuery: () => payeesQuery() as unknown,
  useRequestIdentityMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelIdentityMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

import { DepositPathCard, depositPathState } from './deposit-path-card';

const VENUE = { id: 'v1', name: 'Canchas UX', timezone: 'America/Bogota' };
const PAYEE = { id: 'p1', method: 'bre_b', key: '@ux', holderName: 'Ana Gómez' };

function given(identity: object, payees: { active: object | null; pending: object | null }) {
  identityQuery.mockReturnValue({
    isPending: false,
    isError: false,
    data: { reviewHours: 24, ...identity },
  });
  payeesQuery.mockReturnValue({ isPending: false, isError: false, data: payees });
}

describe('depositPathState', () => {
  const base = {
    trustLevel: 'new' as const,
    identityVerified: false,
    identityPending: false,
    hasActivePayee: false,
    hasPendingPayee: false,
  };

  it('walks identity, payee and deposits', () => {
    expect(depositPathState(base)).toEqual({
      identity: 'todo',
      payee: 'todo',
      holderMismatch: false,
      deposits: 'todo',
    });
    expect(
      depositPathState({ ...base, identityPending: true, hasPendingPayee: true }),
    ).toMatchObject({
      identity: 'waiting',
      payee: 'waiting',
    });
    expect(
      depositPathState({
        ...base,
        trustLevel: 'identity_verified',
        identityVerified: true,
        hasActivePayee: true,
      }),
    ).toEqual({ identity: 'done', payee: 'done', holderMismatch: false, deposits: 'done' });
  });

  it('flags a holder that keeps a verified owner at new', () => {
    expect(
      depositPathState({ ...base, identityVerified: true, hasActivePayee: true }),
    ).toMatchObject({ payee: 'todo', holderMismatch: true, deposits: 'todo' });
  });
});

describe('DepositPathCard', () => {
  beforeEach(() => {
    given({ verified: false, latest: null }, { active: null, pending: null });
  });

  it('puts identity first, with its request form, for a new venue', () => {
    render(<DepositPathCard venue={{ ...VENUE, trustLevel: 'new' }} onGo={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Cobrar anticipo' })).toBeTruthy();
    expect(screen.getByText('1. Verifica tu identidad')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pedir la llamada' })).toBeTruthy();
  });

  it('explains the holder mismatch once identity is verified', () => {
    given(
      { verified: true, latest: { status: 'verified', legalName: 'Ana Gómez' } },
      { active: { ...PAYEE, holderName: 'Pedro Pérez' }, pending: null },
    );
    render(<DepositPathCard venue={{ ...VENUE, trustLevel: 'new' }} onGo={vi.fn()} />);
    expect(screen.getByText('Verificada como Ana Gómez.')).toBeTruthy();
    expect(screen.getByText(/El titular no coincide con tu nombre verificado/)).toBeTruthy();
  });

  it('collapses to one line once the venue can take deposits', () => {
    given(
      { verified: true, latest: { status: 'verified', legalName: 'Ana Gómez' } },
      { active: PAYEE, pending: null },
    );
    render(
      <DepositPathCard venue={{ ...VENUE, trustLevel: 'identity_verified' }} onGo={vi.fn()} />,
    );
    expect(
      screen.getByText('Canchas UX ya puede pedir anticipo. Configúralo en Ajustes.'),
    ).toBeTruthy();
    expect(screen.queryByText('1. Verifica tu identidad')).toBeNull();
  });
});
