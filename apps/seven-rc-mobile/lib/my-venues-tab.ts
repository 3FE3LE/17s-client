/**
 * "My venues" opens the setup wizard instead of the tab when the account is known to own
 * no venues. While the list is still loading (or failed), the tab opens and shows its own
 * loading, error or empty state.
 */
export function opensSetupWizard(venues: readonly unknown[] | undefined): boolean {
  return venues !== undefined && venues.length === 0;
}
