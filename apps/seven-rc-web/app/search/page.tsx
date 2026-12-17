import type { Metadata } from 'next';
import Link from 'next/link';
import { AppBadge, buttonRecipe, cx } from '@17suit/ui';
import { getServerT } from '@/lib/i18n-server';
import { fetchPublicVenues } from '@/lib/public-venue-api';
import { formatMoneyMinor, sportLabel } from '@/lib/seven-rc-format';

interface PageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT('play');
  return { title: t('search.metaTitle'), description: t('search.metaDescription') };
}

/**
 * Public venue directory: the player's way in without an account. A plain GET form, so it
 * works before any JavaScript loads; each card opens the guest booking page `/c/<slug>`.
 */
export default async function SearchPage({ searchParams }: PageProps) {
  const raw = (await searchParams).q;
  const query = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 80) ?? '';
  const [{ t, locale }, venues] = await Promise.all([getServerT('play'), fetchPublicVenues(query)]);
  // Nothing published yet: a search box and "0 complejos" lead nowhere. Say Seven is
  // starting, tell the player how to bring their venue, and give owners the way in.
  if (!query && venues.length === 0) {
    return (
      <LaunchingDirectory
        heading={t('search.title')}
        title={t('search.launching.title')}
        body={t('search.launching.body')}
        players={t('search.launching.players')}
        owners={t('search.launching.owners')}
      />
    );
  }

  return (
    <main className="mx-auto grid w-full max-w-[var(--container-content)] gap-lg px-lg py-xl">
      <header className="grid gap-xs">
        <h1 className="m-0 font-arvo text-2xl leading-[1.2] text-text">{t('search.title')}</h1>
        <p className="m-0 text-md leading-[1.5] text-muted">{t('search.body')}</p>
      </header>

      <form role="search" action="/search" method="get" className="grid gap-xs">
        <label htmlFor="search-q" className="text-sm font-bold text-text">
          {t('search.label')}
        </label>
        <div className="flex gap-sm">
          <input
            id="search-q"
            name="q"
            type="search"
            defaultValue={query}
            maxLength={80}
            autoComplete="off"
            enterKeyHint="search"
            placeholder={t('search.placeholder')}
            className="min-h-11 min-w-0 flex-1 rounded-[var(--radius-md)] border border-border-default bg-surface-panel px-md text-md text-text placeholder:text-muted focus-visible:border-action-primary"
          />
          <button
            type="submit"
            className={buttonRecipe({
              intent: 'primary',
              size: 'md',
              platform: 'web',
              fullWidth: false,
            })}
          >
            {t('search.submit')}
          </button>
        </div>
      </form>

      <section aria-labelledby="search-results" className="grid gap-sm">
        <h2 id="search-results" aria-live="polite" className="m-0 text-sm font-bold text-muted">
          {t('search.results', { count: venues.length })}
        </h2>

        {venues.length === 0 ? (
          <div className="grid justify-items-start gap-sm">
            <p className="m-0 text-md leading-[1.5] text-text">
              {query ? t('search.empty', { query }) : t('search.emptyAll')}
            </p>
            {query ? (
              <Link
                href="/search"
                className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4"
              >
                {t('search.clear')}
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            {venues.some((venue) => venue.isDemo) ? (
              <p className="m-0 max-w-[var(--container-measure)] text-md leading-[1.5] text-muted">
                {t('search.demoNote')}
              </p>
            ) : null}
            <ul className="m-0 grid list-none gap-sm p-0 sm:grid-cols-2">
              {venues.map((venue) => (
                <li key={venue.slug}>
                  <article className="grid h-full gap-sm rounded-[var(--radius-lg)] border border-border-default bg-surface-panel p-md">
                    <div className="grid gap-[2px]">
                      <h3 className="m-0 flex flex-wrap items-center gap-xs font-arvo text-lg leading-[1.25] text-text">
                        {venue.name}
                        {venue.isDemo ? (
                          <AppBadge variant="neutral">{t('search.demoBadge')}</AppBadge>
                        ) : null}
                      </h3>
                      {venue.address ? (
                        <p className="m-0 text-sm leading-[18px] text-muted">{venue.address}</p>
                      ) : null}
                    </div>
                    <p className="m-0 text-sm leading-[18px] text-text">
                      {[
                        ...venue.sportTypes.map((sport) => sportLabel(sport, t)),
                        t('search.courts', { count: venue.pitchCount }),
                      ].join(' · ')}
                    </p>
                    {venue.fromPriceMinor ? (
                      <p className="m-0 text-md font-bold text-text">
                        {t('search.from', {
                          amount: formatMoneyMinor(venue.fromPriceMinor, venue.currency, locale),
                        })}
                      </p>
                    ) : null}
                    <Link
                      href={`/c/${encodeURIComponent(venue.slug)}`}
                      className={cx(
                        buttonRecipe({
                          intent: 'secondary',
                          size: 'md',
                          platform: 'web',
                          fullWidth: true,
                        }),
                        'mt-auto',
                      )}
                    >
                      {t('search.open')}
                      <span className="sr-only">: {venue.name}</span>
                    </Link>
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <p className="m-0 text-md leading-[1.5] text-muted">
        {t('search.ownerPrompt')}{' '}
        <Link
          href="/start"
          className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4"
        >
          {t('search.ownerLink')}
        </Link>
      </p>
    </main>
  );
}

function LaunchingDirectory(copy: {
  heading: string;
  title: string;
  body: string;
  players: string;
  owners: string;
}) {
  return (
    <main className="mx-auto grid w-full max-w-[var(--container-content)] gap-lg px-lg py-xl">
      <header className="grid gap-xs">
        <h1 className="m-0 font-arvo text-2xl leading-[1.2] text-text">{copy.heading}</h1>
      </header>
      <section
        aria-labelledby="launching-title"
        className="grid justify-items-start gap-sm rounded-[var(--radius-lg)] border border-border-default bg-surface-panel p-lg"
      >
        <h2 id="launching-title" className="m-0 font-arvo text-xl leading-[1.25] text-text">
          {copy.title}
        </h2>
        <p className="m-0 max-w-[var(--container-measure)] text-md leading-[1.5] text-text">
          {copy.body}
        </p>
        <p className="m-0 max-w-[var(--container-measure)] text-md leading-[1.5] text-muted">
          {copy.players}
        </p>
        <Link
          href="/start"
          className={buttonRecipe({
            intent: 'primary',
            size: 'md',
            platform: 'web',
            fullWidth: false,
          })}
        >
          {copy.owners}
        </Link>
      </section>
    </main>
  );
}
