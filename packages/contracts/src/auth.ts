import { z } from 'zod';

export const userRoleSchema = z.enum(['SUPERADMIN', 'STORE_OWNER']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const loginRequestSchema = z.strictObject({
  email: z.email('Enter a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(128, 'Password is too long'),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

// The session itself travels in an HttpOnly cookie, so no token appears here.
// Unknown keys (for example a password hash) are stripped on parse.
export const sessionUserSchema = z.object({
  id: z.string().min(1),
  email: z.email(),
  role: userRoleSchema,
});
export type SessionUser = z.infer<typeof sessionUserSchema>;
