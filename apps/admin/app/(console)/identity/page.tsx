import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonRecipe, cx } from '@17suit/ui';
import {
  holderMatchesName,
  parseTab,
  REJECTION_REASONS,
  whatsappLink,
  type ReviewTab,
} from '@/lib/identity-review';
import { isOperator } from '@/lib/operator-access';
import { getSection } from '@/lib/sections';
import {
  listIdentityVerifications,
  PlatformApiError,
  type AdminIdentityVerification,
} from '@/lib/platform-api';
import { approveHolder, approveIdentity, rejectIdentity } from './actions';

const section = getSection('identity');

export const metadata: Metadata = {
  title: section.label,
  description: section.purpose,
};

const TABS: { key: ReviewTab; label: string }[] = [
  { key: 'pending', label: 'Pendientes' },
  { key: 'verified', label: 'Verificadas' },
  { key: 'rejected', label: 'Rechazadas' },
];

const RESULTS: Record<string, string> = {
  approved: 'Identidad aprobada. Se avisó al dueño.',
  rejected: 'Solicitud rechazada. Se avisó al dueño con el motivo.',
  'holder-approved': 'Titular aprobado. El complejo se recalculó.',
};

const ERRORS: Record<string, string> = {
  NOT_OPERATOR: 'La plataforma no te reconoce como operador (revisa OPERATOR_EMAILS en el server).',
  IDENTITY_REVIEW_NOT_PENDING: 'Esa solicitud ya se decidió o el dueño la canceló.',
  PAYEE_NOT_FOUND: 'Ese complejo ya no tiene datos de pago activos.',
  INVALID_NAME: 'El nombre corregido debe tener solo letras (3 a 120).',
  INVALID_REASON: 'Elige un motivo de rechazo.',
};

const button = (intent: 'primary' | 'secondary' | 'danger') =>
  cx(buttonRecipe({ intent, size: 'sm', shape: 'md', fullWidth: false }), 'whitespace-nowrap');

const field =
  'min-h-9 rounded-[var(--radius-md)] border border-border-default bg-surface px-[var(--spacing-sm)] text-sm text-text';

function formatDate(value: string | null): string {
  if (!value) return '';
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date(value));
}

function resultBanner(result: string | undefined) {
  if (!result) return null;
  if (result.startsWith('error:')) {
    const code = result.slice(6);
    return (
      <p role="alert" className="m-0 text-sm leading-[18px] text-destructive">
        {ERRORS[code] ?? `No se pudo completar (${code}).`}
      </p>
    );
  }
  return (
    <p role="status" className="m-0 text-sm leading-[18px] text-text">
      {RESULTS[result] ?? ''}
    </p>
  );
}

function Venues({ item, tab }: { item: AdminIdentityVerification; tab: ReviewTab }) {
  if (item.venues.length === 0) {
    return <p className="m-0 text-sm text-muted">Sin complejos todavía.</p>;
  }
  return (
    <ul className="m-0 grid list-none gap-[var(--spacing-xs)] p-0">
      {item.venues.map((venue) => {
        const holder = venue.payeeHolderName;
        const matches = holder ? holderMatchesName(holder, item.legalName) : false;
        return (
          <li
            key={venue.id}
            className="flex flex-wrap items-center gap-[var(--spacing-sm)] text-sm"
          >
            <span className="font-bold text-text">{venue.name}</span>
            <span className="text-muted">
              {holder ? `Titular: ${holder}` : 'Sin datos de pago activos'}
            </span>
            {holder ? (
              <span className={matches ? 'text-success' : 'text-destructive'}>
                {matches ? 'coincide' : 'no coincide'}
              </span>
            ) : null}
            {tab === 'verified' && holder && !matches ? (
              <form action={approveHolder}>
                <input type="hidden" name="venueId" value={venue.id} />
                <button type="submit" className={button('secondary')}>
                  Aprobar este titular
                </button>
              </form>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function PendingActions({ item }: { item: AdminIdentityVerification }) {
  return (
    <div className="grid gap-[var(--spacing-sm)] md:grid-cols-2">
      <form action={approveIdentity} className="grid content-start gap-[var(--spacing-xs)]">
        <input type="hidden" name="id" value={item.id} />
        <label className="grid gap-[var(--spacing-xs)] text-sm text-text">
          Nombre como aparece en la cédula
          <input
            name="legalName"
            type="text"
            defaultValue={item.legalName}
            autoComplete="off"
            maxLength={120}
            className={field}
          />
        </label>
        <div>
          <button type="submit" className={button('primary')}>
            Aprobar identidad
          </button>
        </div>
      </form>
      <form action={rejectIdentity} className="grid content-start gap-[var(--spacing-xs)]">
        <input type="hidden" name="id" value={item.id} />
        <label className="grid gap-[var(--spacing-xs)] text-sm text-text">
          Motivo del rechazo (lo ve el dueño)
          <select name="reason" required defaultValue="" className={field}>
            <option value="" disabled>
              Elige un motivo
            </option>
            {Object.entries(REJECTION_REASONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div>
          <button type="submit" className={button('danger')}>
            Rechazar
          </button>
        </div>
      </form>
    </div>
  );
}

function RequestCard({ item, tab }: { item: AdminIdentityVerification; tab: ReviewTab }) {
  return (
    <article className="grid gap-[var(--spacing-sm)] rounded-[var(--radius-lg)] border border-border-default bg-surface p-[var(--spacing-md)]">
      <header className="grid gap-[2px]">
        <h2 className="m-0 font-arvo text-md text-text">{item.legalName}</h2>
        <p className="m-0 text-sm leading-[18px] text-muted">
          {item.email ?? 'sin correo'} · pedida {formatDate(item.requestedAt)}
          {item.decidedAt
            ? ` · decidida ${formatDate(item.decidedAt)} por ${item.decidedBy ?? '—'}`
            : ''}
          {item.rejectionReason ? ` · ${REJECTION_REASONS[item.rejectionReason]}` : ''}
        </p>
      </header>
      {item.contactPhone ? (
        <p className="m-0 text-sm">
          <a
            href={whatsappLink(item.contactPhone)}
            target="_blank"
            rel="noreferrer"
            className="font-bold text-text"
          >
            WhatsApp {item.contactPhone}
          </a>
          <span className="text-muted">
            {' '}
            · Pide la cédula y la app del banco con el titular a la vista. No guardes capturas.
          </span>
        </p>
      ) : null}
      <Venues item={item} tab={tab} />
      {tab === 'pending' ? <PendingActions item={item} /> : null}
    </article>
  );
}

export default async function IdentityPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; result?: string }>;
}) {
  if (!(await isOperator())) {
    return null;
  }
  const params = await searchParams;
  const tab = parseTab(params.status);

  let items: AdminIdentityVerification[] = [];
  let loadError: string | null = null;
  try {
    items = await listIdentityVerifications(tab);
  } catch (error) {
    const code = error instanceof PlatformApiError ? (error.code ?? String(error.status)) : null;
    loadError = (code && ERRORS[code]) ?? `No se pudo cargar la cola${code ? ` (${code})` : ''}.`;
  }

  return (
    <section aria-labelledby="identity-title" className="grid gap-[var(--spacing-md)]">
      <header className="grid gap-[var(--spacing-xs)]">
        <h1 id="identity-title" className="m-0 font-arvo text-lg text-text">
          {section.title}
        </h1>
        <p className="m-0 max-w-[var(--container-measure)] text-sm leading-[18px] text-muted">
          {section.purpose}
        </p>
      </header>

      <nav aria-label="Estado" className="flex flex-wrap gap-[var(--spacing-xs)]">
        {TABS.map((item) => (
          <Link
            key={item.key}
            href={`/identity?status=${item.key}`}
            aria-current={item.key === tab ? 'page' : undefined}
            className={button(item.key === tab ? 'primary' : 'secondary')}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {resultBanner(params.result)}

      {loadError ? (
        <p role="alert" className="m-0 text-sm leading-[18px] text-destructive">
          {loadError}
        </p>
      ) : items.length === 0 ? (
        <p className="m-0 text-sm text-muted">
          {tab === 'pending' ? 'No hay solicitudes esperando revisión.' : 'Nada por aquí.'}
        </p>
      ) : (
        <div className="grid gap-[var(--spacing-md)]">
          {items.map((item) => (
            <RequestCard key={item.id} item={item} tab={tab} />
          ))}
        </div>
      )}
    </section>
  );
}
