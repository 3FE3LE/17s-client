import { backendProxyHandlers } from '@/lib/backend-proxy';

/** Notification center and preferences (`/api/notifications/*` on the server). */
export const { GET, POST, PUT, PATCH, DELETE } = backendProxyHandlers('notifications');
