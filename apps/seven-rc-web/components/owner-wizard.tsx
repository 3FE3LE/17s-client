'use client';

import {
  OWNER_DRAFT_LIMITS,
  emptyOwnerDraft,
  nextOwnerDraftStep,
  type OwnerDraft,
  type OwnerDraftHours,
  type OwnerDraftPitch,
  type OwnerDraftVenue,
} from '@17suit/module-seven-reservations-club';
import { useTranslation } from '@17suit/i18n/react';
import { AppButton, AppInput, CheckCircle2, buttonRecipe, cx } from '@17suit/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useRef, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { HintedInput, InlineError, SelectField } from '@/components/seven-rc-ui';
import { OWNER_DRAFT_PUBLISH_PATH, useWebOwnerDraft } from '@/lib/owner-draft-store';
import { formatAmountInput, parseAmount } from '@/lib/owner-payment';
import { formatMoneyMinor, sportLabel, sportOptions } from '@/lib/seven-rc-format';

/*
 * Deferred sign-up wizard for owners (`/start`). Anonymous: every step is kept in
 * localStorage and the account is asked for only on the preview, to publish. The step
 * lives in the URL (`?step=`) so the phone's back button walks the wizard.
 */

const TOTAL_STEPS = 4;
const CURRENCY = 'COP';
const DURATIONS = [60, 90, 120] as const;
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;
const L = OWNER_DRAFT_LIMITS;

const CHOICE_CLASS =
  'flex min-h-11 cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-border-strong px-3 text-md text-text has-[:checked]:border-action-primary has-[:checked]:bg-action-primary-soft has-[:checked]:font-bold';

type Step = 1 | 2 | 3 | 4;

function clampStep(requested: number, reachable: Step): Step {
  if (!Number.isInteger(requested) || requested < 1) return 1;
  return Math.min(requested, reachable) as Step;
}

/** Short weekday name ("lun", "Mon") from Intl: 2024-01-07 is a Sunday. */
function shortWeekday(day: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2024, 0, 7 + day)),
  );
}

function errorText(t: (key: string) => string, message: string | undefined): string | null {
  return message ? t(message) : null;
}

export function OwnerWizard({ signedIn = false }: { signedIn?: boolean }) {
  const { t } = useTranslation('venue');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { draft: stored, save } = useWebOwnerDraft();
  const draft = stored === undefined ? undefined : (stored ?? emptyOwnerDraft());
  const step = clampStep(
    Number(searchParams.get('step') ?? '1'),
    nextOwnerDraftStep(draft ?? null),
  );

  // Moving between steps replaces the page content: the new heading takes focus, but not
  // on the first load (that would skip the page for screen reader users).
  const navigated = useRef(false);
  const headingRef = useCallback((node: HTMLHeadingElement | null) => {
    if (node && navigated.current) node.focus();
  }, []);

  const goTo = useCallback(
    (next: number) => {
      navigated.current = true;
      router.push(`/start?step=${next}`);
    },
    [router],
  );

  const saveAndContinue = useCallback(
    async (patch: Partial<OwnerDraft>) => {
      // `progress` (ids already created by a failed publish) is kept: dropping it would
      // create a second venue. Later edits are made from the owner panel.
      await save({ ...(draft ?? emptyOwnerDraft()), ...patch });
      goTo(Math.min(step + 1, TOTAL_STEPS));
    },
    [draft, goTo, save, step],
  );

  if (!draft) {
    return (
      <p className="m-0 p-md text-md text-muted">
        {t('wizard.stepOf', { step: 1, total: TOTAL_STEPS })}
      </p>
    );
  }

  const back = step === 1 ? '/' : `/start?step=${step - 1}`;

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-[560px] grid-rows-[auto_1fr] px-md pt-md">
      <header className="grid gap-sm pb-md">
        <p className="m-0 text-sm font-bold leading-[18px] text-muted">
          {t('wizard.stepOf', { step, total: TOTAL_STEPS })}
        </p>
        <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-action-primary-soft">
          <div
            className="h-full rounded-full bg-action-primary transition-[width] duration-300"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </header>

      {step === 1 ? (
        <VenueStep
          signedIn={signedIn}
          headingRef={headingRef}
          back={back}
          initial={draft.venue}
          onSubmit={(venue) => saveAndContinue({ venue })}
        />
      ) : step === 2 ? (
        <PitchStep
          headingRef={headingRef}
          back={back}
          initial={draft.pitch}
          onSubmit={(pitch) => saveAndContinue({ pitch })}
        />
      ) : step === 3 ? (
        <HoursStep
          headingRef={headingRef}
          back={back}
          initial={draft.hours}
          onSubmit={(hours) => saveAndContinue({ hours })}
        />
      ) : (
        <PreviewStep
          headingRef={headingRef}
          back={back}
          draft={draft}
          onEdit={goTo}
          signedIn={signedIn}
        />
      )}
    </main>
  );
}

/** Step layout: heading, body, fields and an action bar pinned to the bottom on phones. */
function StepForm({
  headingRef,
  title,
  body,
  back,
  onSubmit,
  submitting,
  children,
}: {
  headingRef: (node: HTMLHeadingElement | null) => void;
  title: string;
  body: string;
  back: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  submitting: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation('venue');
  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-labelledby="wizard-step-title"
      className="flex flex-col"
    >
      <h1
        id="wizard-step-title"
        ref={headingRef}
        tabIndex={-1}
        className="m-0 font-arvo text-xl leading-[1.2] text-text"
      >
        {title}
      </h1>
      <p className="m-0 mt-xs text-md leading-[1.5] text-muted">{body}</p>
      <div className="mt-lg grid gap-md">{children}</div>
      <ActionBar>
        <Link
          href={back}
          className={cx(
            buttonRecipe({ intent: 'secondary', size: 'lg', platform: 'web', fullWidth: false }),
            'shrink-0',
          )}
        >
          {t('wizard.back')}
        </Link>
        <AppButton type="submit" disabled={submitting}>
          {t('wizard.next')}
        </AppButton>
      </ActionBar>
    </form>
  );
}

function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-md mt-auto flex gap-sm border-t border-border-default bg-background px-md pt-sm pb-[calc(var(--spacing-sm)+env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:mt-xl sm:border-0 sm:px-0">
      {children}
    </div>
  );
}

type StepProps<T> = {
  headingRef: (node: HTMLHeadingElement | null) => void;
  back: string;
  initial: T | undefined;
  onSubmit: (value: T) => Promise<void>;
};

const venueSchema = z.object({
  name: z
    .string()
    .trim()
    .min(L.venueNameMin, 'wizard.errors.venueName')
    .max(L.venueNameMax, 'wizard.errors.venueName'),
  city: z.string().trim().min(L.cityMin, 'wizard.errors.city').max(L.cityMax, 'wizard.errors.city'),
});

function VenueStep({
  signedIn,
  headingRef,
  back,
  initial,
  onSubmit,
}: StepProps<OwnerDraftVenue> & { signedIn: boolean }) {
  const { t } = useTranslation('venue');
  const { control, handleSubmit, formState } = useForm<OwnerDraftVenue>({
    resolver: zodResolver(venueSchema),
    defaultValues: initial ?? { name: '', city: '' },
  });
  return (
    <StepForm
      headingRef={headingRef}
      title={t('wizard.venue.title')}
      body={t('wizard.venue.body')}
      back={back}
      submitting={formState.isSubmitting}
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
    >
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <div className="grid gap-xs">
            <AppInput
              name="venueName"
              label={t('wizard.venue.name')}
              placeholder={t('wizard.venue.namePlaceholder')}
              autoComplete="organization"
              maxLength={L.venueNameMax}
              required
              error={fieldState.invalid}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            <InlineError message={errorText(t, fieldState.error?.message)} />
          </div>
        )}
      />
      <Controller
        control={control}
        name="city"
        render={({ field, fieldState }) => (
          <div className="grid gap-xs">
            <AppInput
              name="city"
              label={t('wizard.venue.city')}
              placeholder={t('wizard.venue.cityPlaceholder')}
              autoComplete="address-level2"
              maxLength={L.cityMax}
              required
              error={fieldState.invalid}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            <InlineError message={errorText(t, fieldState.error?.message)} />
          </div>
        )}
      />
      {signedIn ? null : (
        <p className="m-0 text-sm leading-[18px] text-muted">{t('wizard.noAccountYet')}</p>
      )}
    </StepForm>
  );
}

const pitchFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(L.pitchNameMin, 'wizard.errors.pitchName')
    .max(L.pitchNameMax, 'wizard.errors.pitchName'),
  sportType: z.string().min(1),
  duration: z.enum(['60', '90', '120']),
  price: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, 'wizard.errors.price'),
});
type PitchFormValues = z.infer<typeof pitchFormSchema>;

function PitchStep({ headingRef, back, initial, onSubmit }: StepProps<OwnerDraftPitch>) {
  const { t, i18n } = useTranslation('venue');
  const { control, handleSubmit, formState, watch } = useForm<PitchFormValues>({
    resolver: zodResolver(pitchFormSchema),
    defaultValues: {
      name: initial?.name ?? t('wizard.pitch.defaultName'),
      sportType: initial?.sportType ?? 'futbol-5',
      duration: String(initial?.slotDurationMinutes ?? 60) as PitchFormValues['duration'],
      price: initial ? formatAmountInput(initial.basePriceMinor) : '',
    },
  });
  const preview = parseAmount(watch('price'));

  return (
    <StepForm
      headingRef={headingRef}
      title={t('wizard.pitch.title')}
      body={t('wizard.pitch.body')}
      back={back}
      submitting={formState.isSubmitting}
      onSubmit={(event) =>
        void handleSubmit((values) =>
          onSubmit({
            name: values.name.trim(),
            sportType: values.sportType,
            slotDurationMinutes: Number(values.duration),
            basePriceMinor: parseAmount(values.price) ?? 0,
          }),
        )(event)
      }
    >
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <div className="grid gap-xs">
            <AppInput
              name="pitchName"
              label={t('wizard.pitch.name')}
              autoComplete="off"
              maxLength={L.pitchNameMax}
              required
              error={fieldState.invalid}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
            <InlineError message={errorText(t, fieldState.error?.message)} />
          </div>
        )}
      />
      <Controller
        control={control}
        name="sportType"
        render={({ field }) => (
          <SelectField
            label={t('wizard.pitch.sport')}
            name="sportType"
            value={field.value}
            onChangeValue={field.onChange}
            options={sportOptions(t)}
          />
        )}
      />
      <Controller
        control={control}
        name="duration"
        render={({ field }) => (
          <fieldset className="m-0 grid gap-xs border-0 p-0">
            <legend className="mb-xs p-0 text-sm leading-[1.5] text-muted">
              {t('wizard.pitch.duration')}
            </legend>
            <div className="grid grid-cols-3 gap-sm">
              {DURATIONS.map((minutes) => (
                <label key={minutes} className={CHOICE_CLASS}>
                  <input
                    type="radio"
                    name="duration"
                    value={minutes}
                    checked={field.value === String(minutes)}
                    onChange={() => field.onChange(String(minutes))}
                    className="sr-only"
                  />
                  {t('wizard.pitch.minutes', { count: minutes })}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      />
      <Controller
        control={control}
        name="price"
        render={({ field, fieldState }) => (
          <HintedInput
            name="price"
            label={t('wizard.pitch.price')}
            inputMode="decimal"
            autoComplete="off"
            required
            hint={
              preview && preview > 0
                ? t('wizard.pitch.pricePreview', {
                    amount: formatMoneyMinor(preview, CURRENCY, i18n.language),
                  })
                : t('wizard.pitch.priceHint')
            }
            errorMessage={errorText(t, fieldState.error?.message)}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
          />
        )}
      />
    </StepForm>
  );
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const hoursSchema = z
  .object({
    days: z.array(z.number()).min(1, 'wizard.errors.days'),
    openTime: z.string().regex(TIME, 'wizard.errors.closeTime'),
    closeTime: z.string().regex(TIME, 'wizard.errors.closeTime'),
  })
  .refine((hours) => hours.closeTime === '00:00' || hours.closeTime > hours.openTime, {
    path: ['closeTime'],
    message: 'wizard.errors.closeTime',
  });

function HoursStep({ headingRef, back, initial, onSubmit }: StepProps<OwnerDraftHours>) {
  const { t, i18n } = useTranslation('venue');
  const { control, handleSubmit, formState, setValue, watch } = useForm<OwnerDraftHours>({
    resolver: zodResolver(hoursSchema),
    defaultValues: initial ?? {
      days: [1, 2, 3, 4, 5, 6, 0],
      openTime: '08:00',
      closeTime: '22:00',
    },
  });
  const days = watch('days');
  const setDays = (next: number[]) =>
    setValue('days', next, { shouldValidate: formState.isSubmitted });

  return (
    <StepForm
      headingRef={headingRef}
      title={t('wizard.hours.title')}
      body={t('wizard.hours.body')}
      back={back}
      submitting={formState.isSubmitting}
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
    >
      <fieldset className="m-0 grid gap-sm border-0 p-0">
        <legend className="mb-xs p-0 text-sm leading-[1.5] text-muted">
          {t('wizard.hours.days')}
        </legend>
        <div className="grid grid-cols-7 gap-1">
          {MONDAY_FIRST.map((day) => (
            <label key={day} className={cx(CHOICE_CLASS, 'px-0 text-sm capitalize')}>
              <input
                type="checkbox"
                name="days"
                value={day}
                checked={days.includes(day)}
                onChange={(event) =>
                  setDays(
                    event.target.checked
                      ? [...new Set([...days, day])]
                      : days.filter((value) => value !== day),
                  )
                }
                className="sr-only"
              />
              {shortWeekday(day, i18n.language).replace('.', '')}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap gap-md">
          <button
            type="button"
            className="min-h-11 cursor-pointer border-0 bg-transparent px-0 text-sm text-text underline underline-offset-4"
            onClick={() => setDays([1, 2, 3, 4, 5])}
          >
            {t('wizard.hours.weekdays')}
          </button>
          <button
            type="button"
            className="min-h-11 cursor-pointer border-0 bg-transparent px-0 text-sm text-text underline underline-offset-4"
            onClick={() => setDays([1, 2, 3, 4, 5, 6, 0])}
          >
            {t('wizard.hours.allWeek')}
          </button>
        </div>
        <InlineError message={errorText(t, formState.errors.days?.message)} />
      </fieldset>
      <div className="grid grid-cols-2 gap-sm">
        <Controller
          control={control}
          name="openTime"
          render={({ field }) => (
            <AppInput
              type="time"
              name="openTime"
              label={t('wizard.hours.opens')}
              step={900}
              required
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
        <Controller
          control={control}
          name="closeTime"
          render={({ field, fieldState }) => (
            <AppInput
              type="time"
              name="closeTime"
              label={t('wizard.hours.closes')}
              step={900}
              required
              error={fieldState.invalid}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      </div>
      <p className="m-0 text-sm leading-[18px] text-muted">{t('wizard.hours.midnightHint')}</p>
      <InlineError message={errorText(t, formState.errors.closeTime?.message)} />
    </StepForm>
  );
}

function toMinutes(time: string): number {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function fromMinutes(total: number): string {
  const hours = Math.floor(total / 60) % 24;
  return `${String(hours).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** First slots of a day, as the public venue page will list them. */
export function sampleSlots(hours: OwnerDraftHours, durationMinutes: number, count = 4): string[] {
  const open = toMinutes(hours.openTime);
  const close = hours.closeTime === '00:00' ? 24 * 60 : toMinutes(hours.closeTime);
  const slots: string[] = [];
  for (
    let start = open;
    start + durationMinutes <= close && slots.length < count;
    start += durationMinutes
  ) {
    slots.push(fromMinutes(start));
  }
  return slots;
}

function PreviewStep({
  headingRef,
  back,
  draft,
  onEdit,
  signedIn,
}: {
  headingRef: (node: HTMLHeadingElement | null) => void;
  back: string;
  draft: OwnerDraft;
  onEdit: (step: number) => void;
  /** Already signed in: publish straight away instead of going through sign-up. */
  signedIn: boolean;
}) {
  const { t, i18n } = useTranslation('venue');
  const { venue, pitch, hours } = draft;
  if (!venue || !pitch || !hours) return null;

  const publishTarget = encodeURIComponent(OWNER_DRAFT_PUBLISH_PATH);
  const days = [...MONDAY_FIRST]
    .filter((day) => hours.days.includes(day))
    .map((day) => shortWeekday(day, i18n.language).replace('.', ''))
    .join(', ');

  return (
    <section aria-labelledby="wizard-step-title" className="flex flex-col">
      <h1
        id="wizard-step-title"
        ref={headingRef}
        tabIndex={-1}
        className="m-0 font-arvo text-xl leading-[1.2] text-text"
      >
        {t('wizard.preview.title')}
      </h1>
      <p className="m-0 mt-xs text-md leading-[1.5] text-muted">
        {signedIn ? t('wizard.preview.bodySignedIn') : t('wizard.preview.body')}
      </p>

      <article className="mt-lg grid gap-md rounded-[var(--radius-lg)] border border-border-strong bg-background p-md">
        <div className="flex items-start justify-between gap-sm">
          <div className="grid min-w-0 gap-[2px]">
            <h2 className="m-0 break-words font-arvo text-lg leading-[1.3] text-text">
              {venue.name}
            </h2>
            <p className="m-0 text-sm leading-[18px] text-muted">{venue.city}</p>
          </div>
          <EditButton label={venue.name} onPress={() => onEdit(1)} />
        </div>
        <div className="flex items-start justify-between gap-sm border-t border-border-default pt-md">
          <div className="grid min-w-0 gap-[2px]">
            <p className="m-0 font-bold leading-[1.3] text-text">
              {pitch.name} · {sportLabel(pitch.sportType, t)}
            </p>
            <p className="m-0 text-sm leading-[18px] text-muted">
              {t('wizard.preview.perSlot', {
                amount: formatMoneyMinor(pitch.basePriceMinor, CURRENCY, i18n.language),
              })}{' '}
              · {t('wizard.pitch.minutes', { count: pitch.slotDurationMinutes })}
            </p>
          </div>
          <EditButton label={pitch.name} onPress={() => onEdit(2)} />
        </div>
        <div className="flex items-start justify-between gap-sm border-t border-border-default pt-md">
          <div className="grid min-w-0 gap-xs">
            <p className="m-0 text-sm capitalize leading-[18px] text-text">
              {days} · {hours.openTime}–{hours.closeTime === '00:00' ? '24:00' : hours.closeTime}
            </p>
            <p className="m-0 text-sm leading-[18px] text-muted">
              {t('wizard.preview.slotsSample')}
            </p>
            <ul className="m-0 flex list-none flex-wrap gap-xs p-0">
              {sampleSlots(hours, pitch.slotDurationMinutes).map((slot) => (
                <li
                  key={slot}
                  className="rounded-[var(--radius-md)] border border-border-default px-2 py-1 text-sm tabular-nums text-text"
                >
                  {slot}
                </li>
              ))}
            </ul>
          </div>
          <EditButton label={t('wizard.hours.title')} onPress={() => onEdit(3)} />
        </div>
      </article>

      <p className="m-0 mt-md inline-flex items-center gap-xs text-sm leading-[18px] text-muted">
        <CheckCircle2 size={16} aria-hidden className="text-success" />
        {t('wizard.preview.free')}
      </p>

      <ActionBar>
        <Link
          href={back}
          className={cx(
            buttonRecipe({ intent: 'secondary', size: 'lg', platform: 'web', fullWidth: false }),
            'shrink-0',
          )}
        >
          {t('wizard.back')}
        </Link>
        <Link
          href={signedIn ? OWNER_DRAFT_PUBLISH_PATH : `/sign-up?redirect_url=${publishTarget}`}
          className={cx(
            buttonRecipe({ intent: 'primary', size: 'lg', platform: 'web', fullWidth: true }),
          )}
        >
          {signedIn ? t('wizard.preview.ctaSignedIn') : t('wizard.preview.cta')}
        </Link>
      </ActionBar>
      {signedIn ? null : (
        <Link
          href={`/sign-in?redirect_url=${publishTarget}`}
          className="mx-auto mb-md inline-flex min-h-11 items-center text-sm font-bold text-text underline underline-offset-4"
        >
          {t('wizard.preview.signIn')}
        </Link>
      )}
    </section>
  );
}

function EditButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { t } = useTranslation('venue');
  return (
    <button
      type="button"
      onClick={onPress}
      className="min-h-11 shrink-0 cursor-pointer border-0 bg-transparent px-xs text-sm font-bold text-text underline underline-offset-4"
    >
      {t('wizard.edit')}
      <span className="sr-only"> {label}</span>
    </button>
  );
}
