import { describe, expect, it } from 'vitest';
import { opensSetupWizard } from './my-venues-tab';

describe('opensSetupWizard', () => {
  it('sends an account with no venues to the setup wizard', () => {
    expect(opensSetupWizard([])).toBe(true);
  });

  it('opens the tab when the account owns venues', () => {
    expect(opensSetupWizard([{ id: 'v1' }])).toBe(false);
  });

  it('opens the tab while the venue list is unknown', () => {
    expect(opensSetupWizard(undefined)).toBe(false);
  });
});
