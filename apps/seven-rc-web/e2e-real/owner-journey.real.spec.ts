import { expect, test } from '@playwright/test';
import { signInAs } from './support/session';

test('"Mis complejos" sends an account with no venues to the setup wizard', async ({
  context,
  page,
}) => {
  await signInAs(context, 'owner');

  await page.goto('/');
  await expect(page).toHaveURL(/\/play/);

  await page.getByRole('link', { name: 'Mis complejos' }).click();
  await expect(page).toHaveURL(/\/start/);
});
