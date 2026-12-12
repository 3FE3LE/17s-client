// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const requestIdentity = vi.hoisted(() => vi.fn());
const cancel = vi.hoisted(() => vi.fn());
const identityQuery = vi.hoisted(() => vi.fn());
vi.mock('@/lib/owner-queries', () => ({
  useMyIdentityQuery: () => identityQuery() as unknown,
  useRequestIdentityMutation: () => ({ mutateAsync: requestIdentity, isPending: false }),
  useCancelIdentityMutation: () => ({ mutateAsync: cancel, isPending: false }),
}));

import { OwnerVerificationCard } from './owner-verification-card';

const REQUEST = {
  id: 'r1',
  status: 'pending',
  legalName: 'Ana Gómez',
  requestedAt: '2026-12-12T15:00:00.000Z',
  decidedAt: null,
  rejectionReason: null,
};

function showIdentity(data: { verified: boolean; latest: object | null }) {
  identityQuery.mockReturnValue({
    isPending: false,
    isError: false,
    data: { ...data, reviewHours: 24 },
  });
}

describe('OwnerVerificationCard', () => {
  beforeEach(() => {
    requestIdentity.mockReset();
    cancel.mockReset();
    showIdentity({ verified: false, latest: null });
  });

  it('validates the name and phone inline without calling the server', async () => {
    render(<OwnerVerificationCard venue={{ trustLevel: 'new' }} />);
    await userEvent.type(screen.getByLabelText('Nombre completo, como en tu cédula'), 'Ana 2');
    await userEvent.type(screen.getByLabelText('WhatsApp para la llamada'), '3001234567');
    await userEvent.click(screen.getByRole('button', { name: 'Pedir la llamada' }));

    expect(await screen.findByText('Escribe tu nombre completo, solo con letras.')).toBeTruthy();
    expect(screen.getByText(/Usa el número completo con indicativo/)).toBeTruthy();
    expect(requestIdentity).not.toHaveBeenCalled();
  });

  it('sends the name and an E.164 phone without spaces', async () => {
    requestIdentity.mockResolvedValue({ verified: false, latest: REQUEST, reviewHours: 24 });
    render(<OwnerVerificationCard venue={{ trustLevel: 'new' }} />);
    await userEvent.type(screen.getByLabelText('Nombre completo, como en tu cédula'), 'Ana Gómez');
    await userEvent.type(screen.getByLabelText('WhatsApp para la llamada'), '+57 300 123 4567');
    await userEvent.click(screen.getByRole('button', { name: 'Pedir la llamada' }));

    expect(requestIdentity).toHaveBeenCalledWith({
      legalName: 'Ana Gómez',
      contactPhone: '+573001234567',
    });
  });

  it('shows the promised call while pending and lets the owner cancel', async () => {
    showIdentity({ verified: false, latest: REQUEST });
    cancel.mockResolvedValue({ verified: false, latest: null, reviewHours: 24 });
    render(<OwnerVerificationCard venue={{ trustLevel: 'new' }} />);

    expect(screen.getByText(/Te llamamos por WhatsApp en menos de 24 horas/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pedir la llamada' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar solicitud' }));
    expect(cancel).toHaveBeenCalled();
  });

  it('explains a rejection and offers the form again', () => {
    showIdentity({
      verified: false,
      latest: { ...REQUEST, status: 'rejected', rejectionReason: 'could_not_reach' },
    });
    render(<OwnerVerificationCard venue={{ trustLevel: 'new' }} />);

    expect(screen.getByText(/no logramos contactarte en ese WhatsApp/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pedir la llamada' })).toBeTruthy();
  });

  it('tells a verified owner whether the payee holder still blocks deposits', () => {
    showIdentity({ verified: true, latest: { ...REQUEST, status: 'verified' } });
    const { rerender } = render(<OwnerVerificationCard venue={{ trustLevel: 'new' }} />);
    expect(
      screen.getByText(/Identidad verificada como Ana Gómez\. Los anticipos se activan/),
    ).toBeTruthy();

    rerender(<OwnerVerificationCard venue={{ trustLevel: 'identity_verified' }} />);
    expect(screen.getByText(/Este complejo ya puede pedir anticipo/)).toBeTruthy();
  });
});
