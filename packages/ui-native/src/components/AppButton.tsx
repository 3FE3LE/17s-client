import { buttonLabelRecipe, buttonRecipe, cx, type ButtonIntent } from '@17suit/design-system';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

type AppButtonVariant = 'primary' | 'success' | 'destructive' | 'warning' | 'info' | 'neutral';

export interface AppButtonProps extends PropsWithChildren {
  onPress?: (() => void) | undefined;
  variant?: AppButtonVariant;
  disabled?: boolean;
  /** Announces the button as busy (e.g. while its action runs). */
  busy?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Decorative mark before the label (e.g. a provider logo); hidden from screen readers. */
  icon?: ReactNode;
}

export function AppButton({
  children,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
  accessibilityLabel,
  accessibilityHint,
  icon,
}: AppButtonProps) {
  const variantClasses: Record<AppButtonVariant, { container: string; label: string }> = {
    primary: {
      container: 'primary',
      label: 'primary',
    },
    success: {
      container: 'success',
      label: 'success',
    },
    destructive: {
      container: 'danger',
      label: 'danger',
    },
    warning: {
      container: 'warning',
      label: 'warning',
    },
    info: {
      container: 'info',
      label: 'info',
    },
    neutral: {
      container: 'neutral',
      label: 'neutral',
    },
  };
  const colors = variantClasses[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
      {...(accessibilityHint ? { accessibilityHint } : {})}
      className={buttonRecipe({
        intent: colors.container as ButtonIntent,
        shape: 'md',
        platform: 'native',
        disabled,
      })}
    >
      {icon ? (
        <View className="flex-row items-center justify-center gap-2">
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {icon}
          </View>
          <Text className={cx(buttonLabelRecipe({ intent: colors.label as ButtonIntent }))}>
            {children}
          </Text>
        </View>
      ) : (
        <Text className={cx(buttonLabelRecipe({ intent: colors.label as ButtonIntent }))}>
          {children}
        </Text>
      )}
    </Pressable>
  );
}
