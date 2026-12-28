import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email());
// bcrypt ignores everything after 72 bytes
const password = z.string().min(8, 'Password needs at least 8 characters')
  .refine((p) => Buffer.byteLength(p) <= 72, 'Password is too long');

export const registerSchema = z.object({ name: z.string().trim().min(2).max(60), email, password });
export const loginSchema = z.object({ email, password });
