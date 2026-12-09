import { useAppTheme, usePulseAnimation } from '@17suit/ui-native';
import { Redirect, useRootNavigationState } from 'expo-router';
import { useAuth } from '@clerk/clerk-expo';
import { isOwnerDraftComplete } from '@17suit/module-seven-reservations-club';
import { Animated, Image, View } from 'react-native';
import logo from '../assets/icon-17suit.png';
import { useOwnerDraft } from '../lib/owner-draft-store';
import { usePendingBooking } from '../lib/pending-booking-store';

export default function IndexScreen() {
  const rootNavigationState = useRootNavigationState();
  const { isLoaded, isSignedIn } = useAuth();
  const { theme } = useAppTheme();
  const pulse = usePulseAnimation();
  const isNavigationReady = Boolean(rootNavigationState?.key);
  const { draft } = useOwnerDraft();
  // Back from sign-up with a venue built in the wizard: publish it before anything else.
  const publishDraft = Boolean(isSignedIn) && isOwnerDraftComplete(draft ?? null);
  // Back from sign-up with a slot picked on a public venue: confirm it first.
  const { pick } = usePendingBooking();
  const continueBooking = Boolean(isSignedIn) && !publishDraft && Boolean(pick);

  // One account, no roles: a signed-in user lands on home unless a wizard venue or a
  // picked slot is waiting from before sign-up.
  const ready = isNavigationReady && isLoaded && draft !== undefined && pick !== undefined;
  if (ready) {
    if (!isSignedIn) return <Redirect href="/welcome" />;
    if (publishDraft) return <Redirect href="/publish-draft" />;
    if (continueBooking) return <Redirect href="/continue-booking" />;
    return <Redirect href="/home" />;
  }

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
