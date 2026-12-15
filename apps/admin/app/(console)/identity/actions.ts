'use server';

import { redirect } from 'next/navigation';
import {
  approveHolderSchema,
  approveSchema,
  rejectSchema,
  type ReviewTab,
} from '@/lib/identity-review';
import { isOperator } from '@/lib/operator-access';
import { PlatformApiError, platformRequest } from '@/lib/platform-api';

function done(tab: ReviewTab, result: string): never {
  redirect(`/identity?status=${tab}&result=${encodeURIComponent(result)}`);
}

/** Runs one operator call and reports the outcome through the URL. */
async function run(tab: ReviewTab, ok: string, call: () => Promise<unknown>): Promise<never> {
  if (!(await isOperator())) {
    done(tab, 'error:NOT_OPERATOR');
  }
  let result = ok;
  try {
    await call();
  } catch (error) {
    result = `error:${error instanceof PlatformApiError ? (error.code ?? error.status) : 'NETWORK'}`;
  }
  done(tab, result);
}

export async function approveIdentity(formData: FormData): Promise<never> {
  const parsed = approveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) done('pending', 'error:INVALID_NAME');
  const { id, legalName } = parsed.data;
  return run('pending', 'approved', () =>
    platformRequest(`/admin/identity-verifications/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(legalName ? { legalName } : {}),
    }),
  );
}

export async function rejectIdentity(formData: FormData): Promise<never> {
  const parsed = rejectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) done('pending', 'error:INVALID_REASON');
  const { id, reason } = parsed.data;
  return run('pending', 'rejected', () =>
    platformRequest(`/admin/identity-verifications/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  );
}

export async function approveHolder(formData: FormData): Promise<never> {
  const parsed = approveHolderSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) done('verified', 'error:INVALID_VENUE');
  return run('verified', 'holder-approved', () =>
    platformRequest(`/admin/7rc/venues/${parsed.data.venueId}/payee/approve-holder`, {
      method: 'POST',
    }),
  );
}
