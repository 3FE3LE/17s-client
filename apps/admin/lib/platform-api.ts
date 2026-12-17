import 'server-only';

import { loadEnv } from '@17suit/core';
import type { ApiSchema } from '@17suit/core/api-types';
import { auth } from '@clerk/nextjs/server';

export type AdminIdentityVerification = ApiSchema<'AdminIdentityVerificationResponseDto'>;
export type IdentityStatus = ApiSchema<'IdentityVerificationStatus'>;
export type IdentityRejectionReason = ApiSchema<'IdentityRejectionReason'>;

/** Error from the platform API, with the `{ code, errorKey }` contract when it sent one. */
export class PlatformApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
  ) {
    super(`Platform API answered ${status}${code ? ` (${code})` : ''}`);
  }
}

function apiBaseUrl(): string {
  return loadEnv().API_BASE_URL.replace(/\/+$/, '');
}

/**
 * Calls the platform API as the signed-in operator. Server-only: the token
 * never reaches the browser. The server re-checks its OPERATOR_EMAILS list,
 * so this console's allowlist is not the only gate.
 */
export async function platformRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { getToken } = await auth();
  const template = process.env.CLERK_JWT_TEMPLATE?.trim();
  const token = template ? await getToken({ template }) : await getToken();
  if (!token) {
    throw new PlatformApiError(401, null);
  }
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { code?: string } | null;
    throw new PlatformApiError(response.status, body?.code ?? null);
  }
  return (await response.json()) as T;
}

export function listIdentityVerifications(status: IdentityStatus) {
  return platformRequest<AdminIdentityVerification[]>(
    `/admin/identity-verifications?status=${encodeURIComponent(status)}`,
  );
}
