import { expect, test } from '@playwright/test';
import { signInAs } from './support/session';

test('a new account lands on /play with no role step and sees the seeded venue', async ({
  context,
  page,
}) => {
  await signInAs(context, 'player');

  await page.goto('/');
  await expect(page).toHaveURL(/\/play/);
  await expect(page.getByText('Cancha La 70').first()).toBeVisible();

  // The old role picker URL no longer exists as a step.
  await page.goto('/onboarding/role');
  await expect(page).toHaveURL(/\/play/);
});
