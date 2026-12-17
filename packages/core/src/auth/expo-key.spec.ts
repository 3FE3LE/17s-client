import { describe, expect, it } from 'vitest';

import { resolveExpoPublishableKey } from './expo-key';

describe('resolveExpoPublishableKey', () => {
  it('prefers the configured key', () => {
    expect(resolveExpoPublishableKey('pk_live_x', 'true')).toBe('pk_live_x');
  });

  it('falls back to a fake key only in CI', () => {
    expect(resolveExpoPublishableKey(undefined, 'true')).toMatch(/^pk_test_/);
  });

  it('returns undefined outside CI without a key', () => {
    expect(resolveExpoPublishableKey(undefined, undefined)).toBeUndefined();
  });
});
