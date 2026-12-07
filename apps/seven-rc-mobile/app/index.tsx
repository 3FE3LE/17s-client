import {
  useCurrentUserRoleQuery,
  getSevenReservationsClubRoleHomePath,
} from '@17suit/module-seven-reservations-club/client';
import { useAppTheme } from '@17suit/ui-native';
import { usePulseAnimation, useRouteRoleSplash } from '@17suit/ui-native';
import { Redirect, useRouter, useRootNavigationState } from 'expo-router';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { isOwnerDraftComplete } from '@17suit/module-seven-reservations-club';
import { Animated, Image, View } from 'react-native';
import logo from '../assets/icon-17suit.png';
import { useOwnerDraft } from '../lib/owner-draft-store';
import { usePendingBooking } from '../lib/pending-booking-store';

export default function IndexScreen() {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const { role, isLoading, error } = useCurrentUserRoleQuery({
    userId: user?.id,
    enabled: Boolean(user?.id),
  });
  const { theme } = useAppTheme();
  const pulse = usePulseAnimation();
  const isNavigationReady = Boolean(rootNavigationState?.key);
  const { draft } = useOwnerDraft();
  // Back from sign-up with a venue built in the wizard: publish it before anything else.
  const publishDraft = Boolean(isSignedIn) && isOwnerDraftComplete(draft ?? null);
  // Back from sign-up with a slot picked on a public venue: confirm it first.
  const { pick } = usePendingBooking();
  const continueBooking = Boolean(isSignedIn) && !publishDraft && Boolean(pick);

  useRouteRoleSplash({
    router,
    isAuthLoaded: isLoaded,
    isSignedIn,
    isLoading,
    role,
    error,
    roleOnboardingPath: '/role',
    signedOutPath: '/welcome',
    resolveHomePath: getSevenReservationsClubRoleHomePath,
    ready:
      isNavigationReady &&
      draft !== undefined &&
      pick !== undefined &&
      !publishDraft &&
      !continueBooking,
  });

  if (publishDraft && isNavigationReady) return <Redirect href="/publish-draft" />;
  if (continueBooking && isNavigationReady) return <Redirect href="/continue-booking" />;

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.04] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.background,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View style={{ transform: [{ scale }], opacity }}>
        <Image source={logo} style={{ width: 140, height: 140 }} />
      </Animated.View>
    </View>
  );
}
