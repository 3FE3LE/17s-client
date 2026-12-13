'use client';

import { useTranslation } from '@17suit/i18n/react';
import { cx } from '@17suit/ui';

/**
 * Views of the owner panel. One page held everything and ran ~14,700 px on a
 * phone (UX pass, finding 1); each view now shows one job.
 */
export const OWNER_VIEWS = ['today', 'bookings', 'setup', 'pitches'] as const;
export type OwnerView = (typeof OWNER_VIEWS)[number];

/** Checklist targets that live in the Canchas view; every other target is in Ajustes. */
export const PITCH_TARGETS = new Set(['crear-cancha-title', 'horarios-title', 'precio-title']);

export function readViewParam(): OwnerView | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('view');
  return OWNER_VIEWS.find((candidate) => candidate === raw) ?? null;
}

export function writeViewParam(view: OwnerView) {
  const params = new URLSearchParams(window.location.search);
  params.set('view', view);
  // Next keeps its router in sync with the native history API.
  window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
}

export function OwnerViewNav({
  view,
  onSelect,
}: {
  view: OwnerView;
  onSelect: (view: OwnerView) => void;
}) {
  const { t } = useTranslation('owner');
  return (
    <nav aria-label={t('page.views.label')} className="sticky top-0 z-10 bg-background">
      <ul className="m-0 grid list-none grid-cols-4 border-b border-border-default p-0">
        {OWNER_VIEWS.map((key) => (
          <li key={key}>
            <a
              href={`?view=${key}`}
              aria-current={view === key ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                onSelect(key);
              }}
              className={cx(
                'flex min-h-11 items-center justify-center whitespace-nowrap border-b-2 px-xs text-sm no-underline sm:text-md',
                view === key
                  ? 'border-action-primary font-bold text-text'
                  : 'border-transparent text-muted',
              )}
            >
              {t(`page.views.${key}`)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
