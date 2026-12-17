import { AppFrame } from '@17suit/ui';
import type { Metadata } from 'next';
import { NotificationCenter } from '@/components/notification-center';
import { NotificationPreferencesForm } from '@/components/notification-preferences-form';
import { SectionHeader } from '@/components/seven-rc-ui';
import { getServerT } from '@/lib/i18n-server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT('notifications');
  return { title: `${t('page.title')} | Seven Reservations Club`, robots: { index: false } };
}

/** Signed-in only (not in PUBLIC_AUTH_BRIDGE_ROUTES): every notice and push preferences. */
export default async function NotificationsPage() {
  const { t } = await getServerT('notifications');
  const shell = await getServerT('shell');
  return (
    <AppFrame appName={shell.t('brand.product')}>
      <div className="grid gap-xl">
        <section aria-labelledby="notifications-title" className="grid gap-md">
          <SectionHeader id="notifications-title" title={t('page.title')} />
          <NotificationCenter />
        </section>
        <section className="grid gap-md">
          <NotificationPreferencesForm />
        </section>
      </div>
    </AppFrame>
  );
}
