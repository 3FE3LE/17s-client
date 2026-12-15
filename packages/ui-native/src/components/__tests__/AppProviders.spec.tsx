import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { useTranslation } from '@17suit/i18n/react';

vi.mock('expo-font', () => ({ useFonts: () => [true, null] }));
vi.mock('@expo-google-fonts/amaranth', () => ({ Amaranth_400Regular: 1, Amaranth_700Bold: 1 }));
vi.mock('@expo-google-fonts/arvo', () => ({ Arvo_400Regular: 1, Arvo_700Bold: 1 }));
vi.mock('@expo-google-fonts/zilla-slab', () => ({
  ZillaSlab_300Light: 1,
  ZillaSlab_400Regular: 1,
  ZillaSlab_500Medium: 1,
  ZillaSlab_700Bold: 1,
}));
vi.mock('../../i18n/locale-store', () => ({
  getLocale: () => 'en',
  setLocale: () => undefined,
  subscribeLocale: () => () => undefined,
}));
vi.mock('../../theme/theme-context', () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => children,
  useAppTheme: () => ({ theme: { colors: { background: '#fff' } } }),
}));
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: ReactNode }) => children,
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));

import { AppProviders } from '../AppProviders';

const resources = {
  en: { mobile: { greeting: 'Hello' } },
  es: { mobile: { greeting: 'Hola' } },
};

function Probe() {
  const { t } = useTranslation('mobile' as never);
  return <>{(t as (key: string) => string)('greeting')}</>;
}

function render(props: { resources?: typeof resources }) {
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(
      <AppProviders {...props}>
        <Probe />
      </AppProviders>,
    );
  });
  return renderer.toJSON();
}

describe('AppProviders i18n resources', () => {
  it('resolves product catalogs passed through `resources` instead of showing the key', () => {
    const output = JSON.stringify(render({ resources }));
    expect(output).toContain('Hello');
    expect(output).not.toContain('greeting');
  });

  it('falls back to the key when no product catalog is provided', () => {
    expect(JSON.stringify(render({}))).toContain('greeting');
  });
});
