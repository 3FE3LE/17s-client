import { redirect } from 'next/navigation';

/**
 * The role picker is gone: one account books courts and manages venues. Old links and
 * bookmarks land on the general view; "My venues" in the header leads to management.
 */
export default function OnboardingRolePage() {
  redirect('/play');
}
