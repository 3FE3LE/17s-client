'use client';

import { AppButton } from '@17suit/ui';
import { useState } from 'react';
import { InlineError } from '@/components/seven-rc-ui';
import { useSetPitchActiveMutation, type PitchWithPricing } from '@/lib/owner-queries';
import { describeError } from '@/lib/seven-rc-errors';
import { useTranslation } from '@17suit/i18n/react';

/** Retires or reopens a pitch. History stays; an inactive pitch takes no new bookings. */
export function PitchActiveToggle({
  venueId,
  pitch,
}: {
  venueId: string;
  pitch: PitchWithPricing;
}) {
  const { t } = useTranslation('venue');
  const mutation = useSetPitchActiveMutation(pitch.id, venueId);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setError(null);
    try {
      await mutation.mutateAsync({ isActive: !pitch.isActive });
    } catch (caught) {
      setError(describeError(caught, t('pitchActive.failed')));
    }
  }

  return (
    <section aria-labelledby="disponibilidad-title" className="grid gap-sm">
      <h3 id="disponibilidad-title" className="m-0 font-arvo text-md text-text">
        {t('pitchActive.title')}
      </h3>
      <p className="m-0 text-md leading-[1.5] text-text">
        {pitch.isActive ? t('pitchActive.active') : t('pitchActive.inactive')}
      </p>
      <p className="m-0 text-sm leading-[1.5] text-muted">{t('pitchActive.hint')}</p>
      <div className="grid gap-sm sm:max-w-[280px]">
        <AppButton
          type="button"
          variant={pitch.isActive ? 'neutral' : 'primary'}
          disabled={mutation.isPending}
          onPress={() => void toggle()}
        >
          {mutation.isPending
            ? t('pitchActive.saving')
            : pitch.isActive
              ? t('pitchActive.deactivate')
              : t('pitchActive.reactivate')}
        </AppButton>
      </div>
      <InlineError message={error} />
    </section>
  );
}
