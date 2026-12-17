import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OwnerWizard } from '@/components/owner-wizard';
import { getServerT } from '@/lib/i18n-server';
import { getServerAuth } from '@/lib/server-auth';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getServerT('venue');
  return { title: t('wizard.metaTitle') };
}

/** Public: owners build their venue before having an account (deferred sign-up). */
export default async function StartPage() {
  const { userId } = await getServerAuth();
  return (
    <Suspense>
      <OwnerWizard signedIn={Boolean(userId)} />
    </Suspense>
  );
}
