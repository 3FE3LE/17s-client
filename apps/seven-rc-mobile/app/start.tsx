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
import {
  AppButton,
  AppInput,
  AppSelect,
  AppSkeleton,
  GapView,
  useAppTheme,
} from '@17suit/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@clerk/clerk-expo';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, Text, View } from 'react-native';
import { z } from 'zod';
import { FormError } from '../components/form-field';
import { Screen } from '../components/screen';
import { parseMoneyMinor } from '../lib/money-input';
import { useOwnerDraft } from '../lib/owner-draft-store';
import { formatMoney } from '../lib/reservation-format';
import { SPORTS, sportLabel } from '../lib/sports';

/*
 * Owner wizard with deferred sign-up (public route). Mirrors web `/start`: venue, court,
 * hours, preview; the account is asked for only to publish. Each step is its own stack
 * entry (`?step=`), so swipe-back and Android Back walk the wizard.
 */

const TOTAL_STEPS = 4;
const CURRENCY = 'COP';
const DURATIONS = [60, 90, 120] as const;
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0] as const;
const L = OWNER_DRAFT_LIMITS;

type Step = 1 | 2 | 3 | 4;

function clampStep(requested: number, reachable: Step): Step {
  if (!Number.isInteger(requested) || requested < 1) return 1;
  return Math.min(requested, reachable) as Step;
}

function shortWeekday(day: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, 7 + day)))
    .replace('.', '');
}

/** Opening/closing choices every 30 minutes; closing also offers 00:00 (midnight). */
const TIMES = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, '0');
  return `${hours}:${index % 2 ? '30' : '00'}`;
});

export default function StartScreen() {
  const { t: tv } = useTranslation('venue');
  const router = useRouter();
  const params = useLocalSearchParams<{ step?: string }>();
  const { draft: stored, save } = useOwnerDraft();
  const draft = stored === undefined ? undefined : (stored ?? emptyOwnerDraft());
  const step = clampStep(Number(params.step ?? '1'), nextOwnerDraftStep(draft ?? null));

  const saveAndContinue = useCallback(
    async (patch: Partial<OwnerDraft>) => {
      await save({ ...(draft ?? emptyOwnerDraft()), ...patch });
      router.push(`/start?step=${Math.min(step + 1, TOTAL_STEPS)}`);
    },
    [draft, router, save, step],
  );

  if (!draft) {
    return (
      <Screen title={tv('wizard.metaTitle')}>
        <AppSkeleton height={180} rounded="lg" />
      </Screen>
    );
  }

  const subtitle = tv('wizard.stepOf', { step, total: TOTAL_STEPS });
  if (step === 1) {
    return (
      <VenueStep
        subtitle={subtitle}
        initial={draft.venue}
        onSubmit={(venue) => saveAndContinue({ venue })}
      />
    );
  }
  if (step === 2) {
    return (
      <PitchStep
        subtitle={subtitle}
        initial={draft.pitch}
        onSubmit={(pitch) => saveAndContinue({ pitch })}
      />
    );
  }
  if (step === 3) {
    return (
      <HoursStep
        subtitle={subtitle}
        initial={draft.hours}
        onSubmit={(hours) => saveAndContinue({ hours })}
      />
    );
  }
  return <PreviewStep subtitle={subtitle} draft={draft} />;
}

function StepScreen({
  title,
  subtitle,
  body,
  submitting,
  onNext,
  children,
}: {
  title: string;
  subtitle: string;
  body: string;
  submitting: boolean;
  onNext: () => void;
  children: ReactNode;
}) {
  const { t: tv } = useTranslation('venue');
  const { theme } = useAppTheme();
  return (
    <Screen
      title={title}
      subtitle={subtitle}
      footer={
        <AppButton onPress={onNext} disabled={submitting} busy={submitting}>
          {tv('wizard.next')}
        </AppButton>
      }
    >
      <GapView gap="md">
        <Text style={{ color: theme.colors.muted, fontSize: 16, lineHeight: 24 }}>{body}</Text>
        {children}
      </GapView>
    </Screen>
  );
}

type StepProps<T> = {
  subtitle: string;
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

function VenueStep({ subtitle, initial, onSubmit }: StepProps<OwnerDraftVenue>) {
  const { t: tv } = useTranslation('venue');
  const { theme } = useAppTheme();
  const { control, handleSubmit, formState } = useForm<OwnerDraftVenue>({
    resolver: zodResolver(venueSchema),
    defaultValues: initial ?? { name: '', city: '' },
  });
  const errorText = (key?: string) => (key ? tv(key) : null);
  return (
    <StepScreen
      title={tv('wizard.venue.title')}
      subtitle={subtitle}
      body={tv('wizard.venue.body')}
      submitting={formState.isSubmitting}
      onNext={() => void handleSubmit(onSubmit)()}
    >
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <>
            <AppInput
              value={field.value}
              onChangeText={field.onChange}
              label={tv('wizard.venue.name')}
              placeholder={tv('wizard.venue.namePlaceholder')}
              autoComplete="organization-title"
              error={fieldState.invalid}
            />
            <FormError message={errorText(fieldState.error?.message)} />
          </>
        )}
      />
      <Controller
        control={control}
        name="city"
        render={({ field, fieldState }) => (
          <>
            <AppInput
              value={field.value}
              onChangeText={field.onChange}
              label={tv('wizard.venue.city')}
              placeholder={tv('wizard.venue.cityPlaceholder')}
              autoComplete="address-line2"
              error={fieldState.invalid}
            />
            <FormError message={errorText(fieldState.error?.message)} />
          </>
        )}
      />
      <Text style={{ color: theme.colors.muted, fontSize: 14, lineHeight: 18 }}>
        {tv('wizard.noAccountYet')}
      </Text>
    </StepScreen>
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
  price: z.string().refine((value) => (parseMoneyMinor(value) ?? 0) > 0, 'wizard.errors.price'),
});
type PitchFormValues = z.infer<typeof pitchFormSchema>;

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { theme } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: selected ? theme.colors.brandPrimary : theme.colors.surface,
        backgroundColor: selected ? theme.colors.surface : 'transparent',
      }}
    >
      <Text
        style={{ color: theme.colors.text, fontSize: 14, fontWeight: selected ? '700' : '400' }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function PitchStep({ subtitle, initial, onSubmit }: StepProps<OwnerDraftPitch>) {
  const { t: tv, i18n } = useTranslation('venue');
  const { t } = useTranslation('mobile');
  const { theme } = useAppTheme();
  const { control, handleSubmit, formState, watch } = useForm<PitchFormValues>({
    resolver: zodResolver(pitchFormSchema),
    defaultValues: {
      name: initial?.name ?? tv('wizard.pitch.defaultName'),
      sportType: initial?.sportType ?? 'futbol-5',
      duration: String(initial?.slotDurationMinutes ?? 60) as PitchFormValues['duration'],
      price: initial ? String(initial.basePriceMinor / 100) : '',
    },
  });
  const preview = parseMoneyMinor(watch('price'));
  const errorText = (key?: string) => (key ? tv(key) : null);

  return (
    <StepScreen
      title={tv('wizard.pitch.title')}
      subtitle={subtitle}
      body={tv('wizard.pitch.body')}
      submitting={formState.isSubmitting}
      onNext={() =>
        void handleSubmit((values) =>
          onSubmit({
            name: values.name.trim(),
            sportType: values.sportType,
            slotDurationMinutes: Number(values.duration),
            basePriceMinor: parseMoneyMinor(values.price) ?? 0,
          }),
        )()
      }
    >
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <>
            <AppInput
              value={field.value}
              onChangeText={field.onChange}
              label={tv('wizard.pitch.name')}
              error={fieldState.invalid}
            />
            <FormError message={errorText(fieldState.error?.message)} />
          </>
        )}
      />
      <Controller
        control={control}
        name="sportType"
        render={({ field }) => (
          <AppSelect
            value={field.value}
            onChangeValue={field.onChange}
            label={tv('wizard.pitch.sport')}
            options={SPORTS.map((sport) => ({
              value: sport.value,
              label: sportLabel(sport.value, t),
            }))}
          />
        )}
      />
      <Controller
        control={control}
        name="duration"
        render={({ field }) => (
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={tv('wizard.pitch.duration')}
            style={{ gap: 6 }}
          >
            <Text style={{ color: theme.colors.muted, fontSize: 14, lineHeight: 21 }}>
              {tv('wizard.pitch.duration')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {DURATIONS.map((minutes) => (
                <Chip
                  key={minutes}
                  label={tv('wizard.pitch.minutes', { count: minutes })}
                  selected={field.value === String(minutes)}
                  onPress={() => field.onChange(String(minutes))}
                />
              ))}
            </View>
          </View>
        )}
      />
      <Controller
        control={control}
        name="price"
        render={({ field, fieldState }) => (
          <>
            <AppInput
              value={field.value}
              onChangeText={field.onChange}
              label={tv('wizard.pitch.price')}
              keyboardType="decimal-pad"
              error={fieldState.invalid}
            />
            <Text style={{ color: theme.colors.muted, fontSize: 13, lineHeight: 18 }}>
              {preview && preview > 0
                ? tv('wizard.pitch.pricePreview', {
                    amount: formatMoney(preview, CURRENCY, i18n.language) ?? '',
                  })
                : tv('wizard.pitch.priceHint')}
            </Text>
            <FormError message={errorText(fieldState.error?.message)} />
          </>
        )}
      />
    </StepScreen>
  );
}

const hoursSchema = z
  .object({
    days: z.array(z.number()).min(1, 'wizard.errors.days'),
    openTime: z.string(),
    closeTime: z.string(),
  })
  .refine((hours) => hours.closeTime === '00:00' || hours.closeTime > hours.openTime, {
    path: ['closeTime'],
    message: 'wizard.errors.closeTime',
  });

function HoursStep({ subtitle, initial, onSubmit }: StepProps<OwnerDraftHours>) {
  const { t: tv, i18n } = useTranslation('venue');
  const { theme } = useAppTheme();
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
  const errorText = (key?: string) => (key ? tv(key) : null);
  const timeOptions = TIMES.map((value) => ({ value, label: value }));

  return (
    <StepScreen
      title={tv('wizard.hours.title')}
      subtitle={subtitle}
      body={tv('wizard.hours.body')}
      submitting={formState.isSubmitting}
      onNext={() => void handleSubmit(onSubmit)()}
    >
      <View style={{ gap: 6 }}>
        <Text style={{ color: theme.colors.muted, fontSize: 14, lineHeight: 21 }}>
          {tv('wizard.hours.days')}
        </Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {MONDAY_FIRST.map((day) => (
            <Chip
              key={day}
              label={shortWeekday(day, i18n.language)}
              selected={days.includes(day)}
              onPress={() =>
                setDays(days.includes(day) ? days.filter((value) => value !== day) : [...days, day])
              }
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setDays([1, 2, 3, 4, 5])}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: theme.colors.text, textDecorationLine: 'underline' }}>
              {tv('wizard.hours.weekdays')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setDays([1, 2, 3, 4, 5, 6, 0])}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text style={{ color: theme.colors.text, textDecorationLine: 'underline' }}>
              {tv('wizard.hours.allWeek')}
            </Text>
          </Pressable>
        </View>
        <FormError message={errorText(formState.errors.days?.message)} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="openTime"
            render={({ field }) => (
              <AppSelect
                value={field.value}
                onChangeValue={field.onChange}
                label={tv('wizard.hours.opens')}
                options={timeOptions}
              />
            )}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Controller
            control={control}
            name="closeTime"
            render={({ field, fieldState }) => (
              <AppSelect
                value={field.value}
                onChangeValue={field.onChange}
                label={tv('wizard.hours.closes')}
                options={timeOptions}
                error={fieldState.invalid}
              />
            )}
          />
        </View>
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 13, lineHeight: 18 }}>
        {tv('wizard.hours.midnightHint')}
      </Text>
      <FormError message={errorText(formState.errors.closeTime?.message)} />
    </StepScreen>
  );
}

function PreviewStep({ subtitle, draft }: { subtitle: string; draft: OwnerDraft }) {
  const { t: tv, i18n } = useTranslation('venue');
  const { t } = useTranslation('mobile');
  const { theme } = useAppTheme();
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { venue, pitch, hours } = draft;
  if (!venue || !pitch || !hours) return null;

  const days = MONDAY_FIRST.filter((day) => hours.days.includes(day))
    .map((day) => shortWeekday(day, i18n.language))
    .join(', ');
  const line = { color: theme.colors.text, fontSize: 16, lineHeight: 22 } as const;
  const muted = { color: theme.colors.muted, fontSize: 14, lineHeight: 18 } as const;

  return (
    <Screen
      title={tv('wizard.preview.title')}
      subtitle={subtitle}
      footer={
        isSignedIn ? (
          // Signed in ("My venues" with none yet): publish with this account.
          <AppButton onPress={() => router.replace('/publish-draft')}>
            {tv('wizard.preview.ctaSignedIn')}
          </AppButton>
        ) : (
          <>
            <AppButton onPress={() => router.push('/sign-up')}>
              {tv('wizard.preview.cta')}
            </AppButton>
            <AppButton variant="neutral" onPress={() => router.push('/sign-in')}>
              {tv('wizard.preview.signIn')}
            </AppButton>
          </>
        )
      }
    >
      <GapView gap="md">
        <Text style={{ ...muted, fontSize: 16, lineHeight: 24 }}>{tv('wizard.preview.body')}</Text>
        <View
          style={{
            gap: 12,
            padding: 16,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: theme.colors.surface,
          }}
        >
          <View style={{ gap: 2 }}>
            <Text accessibilityRole="header" style={{ ...line, fontSize: 20, fontWeight: '700' }}>
              {venue.name}
            </Text>
            <Text style={muted}>{venue.city}</Text>
          </View>
          <View style={{ gap: 2 }}>
            <Text style={{ ...line, fontWeight: '700' }}>
              {pitch.name} · {sportLabel(pitch.sportType, t)}
            </Text>
            <Text style={muted}>
              {tv('wizard.preview.perSlot', {
                amount: formatMoney(pitch.basePriceMinor, CURRENCY, i18n.language) ?? '',
              })}{' '}
              · {tv('wizard.pitch.minutes', { count: pitch.slotDurationMinutes })}
            </Text>
          </View>
          <Text style={line}>
            {days} · {hours.openTime}–{hours.closeTime === '00:00' ? '24:00' : hours.closeTime}
          </Text>
          <AppButton variant="neutral" onPress={() => router.push('/start?step=1')}>
            {tv('wizard.edit')}
          </AppButton>
        </View>
        <Text style={muted}>{tv('wizard.preview.free')}</Text>
      </GapView>
    </Screen>
  );
}
