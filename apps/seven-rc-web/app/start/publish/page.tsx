import { getCurrentUserRole } from '@/lib/current-user-role';
import { PublishDraftClient } from './publish-draft-client';

/** Signed-in end of the owner wizard: sign-up comes back here to publish the draft. */
export default async function PublishDraftPage() {
  const { role } = await getCurrentUserRole();
  return <PublishDraftClient initialRole={role} />;
}
