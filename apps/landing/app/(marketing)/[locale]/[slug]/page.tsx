import { SUPPORTED_LOCALES, isLocale, type Locale } from '@17suit/i18n';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  StatusBadge,
  productButtonClass,
  secondaryButtonClass,
  sectionHeadingClass,
  textLinkClass,
} from '../../../components/landing-ui';
import {
  ConceptSketch,
  FifteenReviewMock,
  SevenSlotMock,
  isConceptKey,
  type MockProps,
} from '../../../components/product-mocks';
import { SiteHeader } from '../../../components/site-header';
import { getT, tItems, tList, type LandingT } from '../../../i18n';
import { LEGAL_PUBLISHED } from '../../../lib/legal';
import { localePath } from '../../../lib/locale-path';
import {
  getProduct,
  getProductAppUrl,
  legacySlugRedirects,
  products,
  type Product,
} from '../../../lib/products';
import { absoluteUrl, pageAlternates } from '../../../lib/site-url';

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams(): Array<{ locale: string; slug: string }> {
  const slugs = [...products.map((product) => product.slug), ...Object.keys(legacySlugRedirects)];
  return SUPPORTED_LOCALES.flatMap((locale) => slugs.map((slug) => ({ locale, slug })));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const t = getT(locale);
  const product = getProduct(slug);

  if (!product) {
    return { title: t('meta.notFoundTitle'), robots: { index: false } };
  }

  const title = `${product.name} | ${t('meta.siteName')}`;
  const description = t(`products.${product.accentKey}.tagline`);

  return {
    title,
    description,
    alternates: pageAlternates(locale, `/${product.slug}`),
    openGraph: {
      type: 'website',
      locale,
      url: absoluteUrl(locale, `/${product.slug}`),
      title,
      description,
    },
  };
}

function authHref(path: '/sign-in' | '/sign-up', target: string | null): string {
  return target ? `${path}?redirect_url=${encodeURIComponent(target)}` : path;
}

const productMocks: Partial<Record<Product['accentKey'], (props: MockProps) => React.JSX.Element>> =
  {
    fifteen: FifteenReviewMock,
    seven: SevenSlotMock,
  };

function ProductCta({
  product,
  appUrl,
  locale,
  t,
}: {
  product: Product;
  appUrl: string | null;
  locale: Locale;
  t: LandingT;
}) {
  if (appUrl) {
    return (
      <div className="mt-[var(--spacing-xl)] grid gap-[var(--spacing-sm)]">
        {product.status === 'beta' ? (
          <p className="m-0 max-w-[52ch] text-sm leading-[1.4] text-muted">
            {t('product.betaNote')}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
          <a href={appUrl} className={productButtonClass}>
            {t('product.tryProduct', { name: product.shortName })}
            <ArrowUpRightIcon />
          </a>
          <a href="#how-it-works" className={secondaryButtonClass}>
            {t('product.howItWorks')}
            <ArrowDownIcon />
          </a>
          <Link href={localePath(locale, '/')} className={textLinkClass}>
            {t('product.backHome')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-[var(--spacing-xl)] grid gap-[var(--spacing-sm)]">
      <p className="m-0 max-w-[48ch] text-md leading-[1.5] text-muted">
        {t('product.notOpen', { name: product.name, short: product.shortName })}
      </p>
      <div className="flex flex-wrap items-center gap-[var(--spacing-sm)]">
        <Link href="/sign-up" className={productButtonClass}>
          {t('product.createSuitAccount')}
        </Link>
        <a href="#how-it-works" className={textLinkClass}>
          {t('product.howItWillWork')}
        </a>
      </div>
    </div>
  );
}

/*
 * Neutral pointer to the privacy policy for products that ask for account access
 * (Fifteen's Gmail step). Make no claims here about scopes, storage or retention:
 * that text belongs to the owner-written /privacidad page. Until LEGAL_PUBLISHED
 * is true there is no policy to read, so the block says so instead of linking.
 */
function DataNotice({ anchor, locale, t }: { anchor: string; locale: Locale; t: LandingT }) {
  if (!LEGAL_PUBLISHED) {
    return (
      <aside
        aria-labelledby="data-notice-title"
        className="mt-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-line bg-surface px-[var(--spacing-lg)] py-[var(--spacing-sm)]"
      >
        <h3
          id="data-notice-title"
          className="m-0 font-arvo text-md font-bold leading-[1.3] text-text"
        >
          {t('product.dataTitle')}
        </h3>
        {/* TODO(legal): restore the policy link below by setting LEGAL_PUBLISHED. */}
        <p className="m-0 mt-[2px] text-md leading-[1.5] text-muted">
          {t('product.policyInReview')}
        </p>
      </aside>
    );
  }

  return (
    <aside
      aria-labelledby="data-notice-title"
      className="mt-[var(--spacing-md)] flex flex-wrap items-center justify-between gap-x-[var(--spacing-lg)] gap-y-[var(--spacing-xs)] rounded-[var(--radius-lg)] border border-line bg-surface px-[var(--spacing-lg)] py-[var(--spacing-sm)]"
    >
      <div className="min-w-0">
        <h3
          id="data-notice-title"
          className="m-0 font-arvo text-md font-bold leading-[1.3] text-text"
        >
          {t('product.dataTitle')}
        </h3>
        <p className="m-0 mt-[2px] text-md leading-[1.5] text-muted">{t('product.dataBody')}</p>
      </div>
      <Link
        href={`${localePath(locale, '/privacy')}#${anchor}`}
        className="inline-flex min-h-11 items-center gap-2 font-bold text-product underline underline-offset-4"
      >
        {t('product.readPolicy')}
        <ArrowRightIcon />
      </Link>
    </aside>
  );
}

export default async function ProductLandingPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const t = getT(locale);

  const legacyTarget = legacySlugRedirects[slug];
  if (legacyTarget) {
    permanentRedirect(localePath(locale, `/${legacyTarget}`));
  }

  const product = getProduct(slug);
  if (!product) {
    notFound();
  }

  const appUrl = getProductAppUrl(product);
  const isSoon = product.status === 'soon';
  const Mock = productMocks[product.accentKey];
  const concept = isConceptKey(product.accentKey) ? product.accentKey : null;
  const hasVisual = Boolean(Mock || concept);
  const copyKey = `products.${product.accentKey}`;
  const steps = tItems<{ title: string; body: string }>(t, `${copyKey}.steps`);
  const highlights = tList(t, `${copyKey}.highlights`);

  return (
    <main data-product={product.accentKey} className="min-h-screen bg-suit-canvas text-text">
      <div className="mx-auto max-w-[1120px] px-[var(--spacing-md)] pb-[var(--spacing-x3l)] pt-[var(--spacing-md)] md:px-[var(--spacing-lg)] md:pb-[var(--spacing-x4l)] md:pt-[var(--spacing-lg)]">
        <SiteHeader signInHref={authHref('/sign-in', appUrl)} />

        <section
          aria-labelledby="product-title"
          className={`grid grid-cols-1 gap-x-[var(--spacing-x3l)] gap-y-[var(--spacing-lg)] ${
            hasVisual ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:grid-rows-[auto_1fr]' : ''
          }`}
        >
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <div className="flex items-center gap-[var(--spacing-md)]">
              <span
                aria-hidden="true"
                className="select-none font-arvo text-[clamp(48px,5vw,64px)] font-bold leading-[0.8] tracking-[-0.04em] text-product"
              >
                {product.numeral}
              </span>
              <StatusBadge
                status={product.status}
                upNext={product.upNext}
                label={product.upNext ? t('status.next') : t(`status.${product.status}`)}
              />
            </div>
            <h1
              id="product-title"
              className="m-0 mt-[var(--spacing-md)] text-balance font-arvo text-[clamp(36px,5vw,60px)] font-bold leading-[1.05] tracking-[-0.025em] text-text"
            >
              {product.name}
            </h1>
          </div>

          {hasVisual ? (
            <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
              {Mock ? <Mock t={t} /> : concept ? <ConceptSketch concept={concept} t={t} /> : null}
            </div>
          ) : null}

          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            <p className="m-0 max-w-[30ch] text-balance font-arvo text-[clamp(24px,2.4vw,28px)] font-normal leading-[1.28] text-product">
              {t(`${copyKey}.headline`)}
            </p>
            <p className="m-0 mt-[var(--spacing-md)] max-w-[60ch] text-[clamp(16px,1.4vw,18px)] leading-[1.55] text-muted">
              {t(`${copyKey}.summary`)}
            </p>
            <ProductCta product={product} appUrl={appUrl} locale={locale} t={t} />
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="steps-title"
          className="mt-[var(--spacing-x4l)] scroll-mt-[var(--spacing-lg)]"
        >
          <h2 id="steps-title" className={sectionHeadingClass}>
            {isSoon ? t('product.howItWillWork') : t('product.howItWorks')}
          </h2>
          <ol className="m-0 mt-[var(--spacing-lg)] grid list-none grid-cols-1 gap-[var(--spacing-md)] p-0 md:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="rounded-[var(--radius-lg)] border border-line bg-[color-mix(in_oklab,var(--landing-product)_13%,var(--color-surface))] p-[var(--spacing-lg)]"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-product font-arvo text-lg font-bold leading-none text-on-product">
                  <span className="sr-only">{t('product.step')} </span>
                  {index + 1}
                </span>
                <h3 className="m-0 mt-[var(--spacing-md)] font-arvo text-lg font-bold leading-[1.25] text-text">
                  {step.title}
                </h3>
                <p className="m-0 mt-[var(--spacing-sm)] text-md leading-[1.5] text-muted">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
          {product.privacyAnchor ? (
            <DataNotice anchor={product.privacyAnchor} locale={locale} t={t} />
          ) : null}
        </section>

        <section
          aria-labelledby="highlights-title"
          className="mt-[var(--spacing-x3l)] grid grid-cols-1 items-start gap-[var(--spacing-lg)] border-t border-line pt-[var(--spacing-xl)] md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"
        >
          <h2 id="highlights-title" className={sectionHeadingClass}>
            {isSoon ? t('product.whatYouWillBeAbleTo') : t('product.whatYouCan')}
          </h2>
          <ul className="m-0 grid list-none gap-[var(--spacing-md)] p-0">
            {highlights.map((highlight) => (
              <li key={highlight} className="flex items-start gap-[var(--spacing-sm)]">
                <span
                  aria-hidden="true"
                  className="mt-[8px] size-2.5 shrink-0 rounded-full bg-product"
                />
                <span className="text-md leading-[1.5] text-text">{highlight}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
