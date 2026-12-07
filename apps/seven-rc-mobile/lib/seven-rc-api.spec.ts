import { afterEach, describe, expect, it, vi } from 'vitest';

const expo = vi.hoisted(() => {
  // Dev-only fallbacks (emulator, localhost) are added only when __DEV__ is true.
  (globalThis as { __DEV__?: boolean }).__DEV__ = true;
  return { hostUri: undefined as string | undefined };
});
vi.mock('expo-constants', () => ({
  default: {
    get expoConfig() {
      return { hostUri: expo.hostUri };
    },
  },
}));
vi.mock('@17suit/module-seven-reservations-club', () => ({}));

import { resolveApiBaseUrls } from './seven-rc-api';

afterEach(() => {
  expo.hostUri = undefined;
});

describe('resolveApiBaseUrls', () => {
  it('puts the loopback API first when Metro is reached over USB', () => {
    // Regression: 10.0.2.2 (emulator only) came first and POSTs never failed over,
    // so publishing a venue from a real phone timed out.
    expo.hostUri = '127.0.0.1:8087';
    expect(resolveApiBaseUrls()[0]).toBe('http://127.0.0.1:4000/api');
  });

  it('uses the laptop LAN address when Metro is reached over Wi-Fi', () => {
    expo.hostUri = '192.168.101.77:8087';
    expect(resolveApiBaseUrls()[0]).toBe('http://192.168.101.77:4000/api');
  });

  it('keeps the dev fallbacks after the derived address', () => {
    expo.hostUri = 'localhost:8087';
    expect(resolveApiBaseUrls()).toEqual(['http://localhost:4000/api', 'http://10.0.2.2:4000/api']);
  });
});
