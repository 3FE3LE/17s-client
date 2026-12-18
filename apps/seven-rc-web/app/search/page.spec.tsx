import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/public-venue-api', () => ({ fetchPublicVenues: vi.fn() }));
vi.mock('@/lib/i18n-server', async () => {
  const { createI18n } = await import('@17suit/i18n');
  const { sevenRcResources } = await import('@17suit/module-seven-reservations-club/i18n');
  const i18n = createI18n({ locale: 'es', resources: sevenRcResources });
  return {
    getServerT: (ns: 'play') => Promise.resolve({ t: i18n.getFixedT('es', ns), locale: 'es' }),
  };
});

import { fetchPublicVenues } from '@/lib/public-venue-api';
import SearchPage from './page';

const fetchMock = vi.mocked(fetchPublicVenues);

async function render(q?: string | string[]) {
  return renderToStaticMarkup(
    await SearchPage({ searchParams: Promise.resolve(q === undefined ? {} : { q }) }),
  );
}

beforeEach(() => {
  fetchMock.mockReset();
});

describe('SearchPage', () => {
  it('lists published venues as cards that open guest booking, no account needed', async () => {
    fetchMock.mockResolvedValue([
      {
        slug: 'cancha-la-70',
        name: 'Cancha La 70',
        address: 'Laureles, Medellín',
        currency: 'COP',
        sportTypes: ['futbol-5'],
        pitchCount: 2,
        isDemo: false,
        fromPriceMinor: 12_000_000,
      },
    ]);

    const html = await render('  laureles ');

    expect(fetchMock).toHaveBeenCalledWith('laureles');
    expect(html).toContain('Reserva como invitado: no necesitas cuenta.');
    expect(html).toContain('1 complejo');
    expect(html).toContain('Cancha La 70');
    expect(html).toContain('2 canchas');
    expect(html).toMatch(/Desde \$\s?120\.000 por turno/);
    expect(html).toContain('href="/c/cancha-la-70"');
    expect(html).toContain('value="laureles"');
  });

  it('says Seven is starting when nothing is published, with the way in for owners', async () => {
    fetchMock.mockResolvedValue([]);

    const html = await render();

    expect(html).toContain('Seven está empezando');
    expect(html).toContain('Cuéntale al administrador');
    expect(html).toContain('href="/start"');
    // A search box and "0 complejos" would lead nowhere.
    expect(html).not.toContain('role="search"');
    expect(html).not.toContain('0 complejos');
  });

  it('labels the demo venue and says why it is there', async () => {
    fetchMock.mockResolvedValue([
      {
        slug: 'demo-17suit',
        name: 'Complejo Demo 17Suit',
        address: 'Medellín',
        currency: 'COP',
        sportTypes: ['futbol-5', 'padel'],
        pitchCount: 8,
        isDemo: true,
        fromPriceMinor: 5_000_000,
      },
    ]);

    const html = await render();

    expect(html).toContain('Complejo Demo 17Suit');
    expect(html).toContain('>Demo<');
    expect(html).toContain('uno de demostración para probar cómo se reserva');
    expect(html).toContain('href="/c/demo-17suit"');
  });

  it('explains an empty search and offers the full list', async () => {
    fetchMock.mockResolvedValue([]);

    const html = await render('zzz');

    expect(html).toContain('Aún no hay complejos para “zzz”.');
    expect(html).toContain('href="/search"');
  });

  it('without a term lists everything and caps a pasted long term', async () => {
    fetchMock.mockResolvedValue([]);

    await render();
    expect(fetchMock).toHaveBeenLastCalledWith('');

    await render(['a'.repeat(200), 'b']);
    expect(fetchMock).toHaveBeenLastCalledWith('a'.repeat(80));
  });
});
