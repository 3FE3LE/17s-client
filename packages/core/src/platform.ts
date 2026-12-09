import { z } from 'zod';

export const PlatformUserSchema = z.object({
  id: z.string().min(1),
  clerkUserId: z.string().min(1),
  email: z.string().email().nullable(),
  name: z.string().min(1).nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type PlatformUser = z.infer<typeof PlatformUserSchema>;
