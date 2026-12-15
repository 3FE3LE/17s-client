import { sevenRcResources } from '@17suit/module-seven-reservations-club/i18n';
import { WebAuthProvider } from '@17suit/core/auth/next';
import { AppProductFooter, buttonRecipe, ThemeScript } from '@17suit/ui';
import { getServerT } from '@/lib/i18n-server';
import { AppProviders } from '@17suit/ui/app-providers';
import { getServerAuth } from '@/lib/server-auth';
import type { Metadata } from 'next';
import { Amaranth, Arvo, Zilla_Slab } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SevenRcClientProviders } from '@/components/seven-rc-client-providers';
import { NotificationBell } from '@/components/notification-bell';
import { SignOutControl } from '@/components/sign-out-control';
import './globals.css';

const amaranth = Amaranth({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-amaranth',
  display: 'swap',
});

const arvo = Arvo({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-arvo',
  display: 'swap',
});

const zillaSlab = Zilla_Slab({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  variable: '--font-zilla',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT('shell');
  return {
    title: 'Seven Reservations Club | 17Suit',
    description: t('meta.description'),
    icons: {
      icon: [
        { url: '/icon-17suit.ico', type: 'image/x-icon' },
        { url: '/icon-17suit.png', type: 'image/png', sizes: '200x200' },
      ],
      shortcut: '/icon-17suit.ico',
      apple: '/icon-17suit.png',
    },
  };
}

const footerButton = (intent: 'primary' | 'secondary') =>
  buttonRecipe({ intent, size: 'sm', platform: 'web', fullWidth: false });

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { t, locale } = await getServerT('shell');
  const { userId } = await getServerAuth();
  const isSignedIn = Boolean(userId);

  return (
    <html
      lang={locale}
      className={`${amaranth.variable} ${arvo.variable} ${zillaSlab.variable}`}
      // ThemeScript sets the `dark` class before hydration.
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body>
        <WebAuthProvider>
          <AppProviders locale={locale} resources={sevenRcResources}>
            <SevenRcClientProviders>
              {isSignedIn ? (
                <header className="bg-background px-lg pt-sm">
                  <nav
                    aria-label={t('nav.label')}
                    className="mx-auto flex w-full max-w-[var(--container-content)] flex-wrap justify-end gap-sm"
                  >
                    <Link href="/play" className={footerButton('secondary')}>
                      {t('nav.bookCourts')}
                    </Link>
                    {/* /owner opens the setup wizard when the account has no venue yet. */}
                    <Link href="/owner" className={footerButton('secondary')}>
                      {t('nav.myVenues')}
                    </Link>
                    <NotificationBell className={footerButton('secondary')} />
                    <SignOutControl className={footerButton('secondary')} />
                  </nav>
                </header>
              ) : null}
              {children}
              <AppProductFooter
                productName="Seven Reservations Club"
                productSlug="seven-reservations-club"
                productTagline={t('footer.productTagline')}
                suiteName="17Suit"
                actionControls={
                  isSignedIn ? (
                    <>
                      <Link href="/" className={footerButton('secondary')}>
                        {t('footer.goToDashboard')}
                      </Link>
                      <SignOutControl className={footerButton('secondary')} />
                    </>
                  ) : (
                    <>
                      <Link href="/sign-in?redirect_url=/" className={footerButton('secondary')}>
                        {t('footer.signIn')}
                      </Link>
                      <Link href="/sign-up?redirect_url=/" className={footerButton('primary')}>
                        {t('footer.signUp')}
                      </Link>
                    </>
                  )
                }
              />
            </SevenRcClientProviders>
          </AppProviders>
        </WebAuthProvider>
      </body>
    </html>
  );
}
