import { AppTypography, useAppTheme } from '@17suit/ui-native';
import { Text } from 'react-native';

export function SectionTitle({ children }: { children: string }) {
  return (
    <AppTypography variant="subtitle2" accessibilityRole="header" style={{ marginTop: 8 }}>
      {children}
    </AppTypography>
  );
}

export function Caption({ children }: { children: string }) {
  const { theme } = useAppTheme();
  return (
    // Not a live region: "Actualizado hace X" would be read out every minute.
    <Text style={{ color: theme.colors.muted, fontSize: 13, lineHeight: 18 }}>{children}</Text>
  );
}
