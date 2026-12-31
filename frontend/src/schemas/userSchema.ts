import { z } from 'zod'

export const userSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(1, 'Full name is required')
    .min(2, 'Full name must be at least 2 characters'),
  last_name: z.string().optional(),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, dots, and underscores'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Please enter a valid email address'),
  department_name: z.string().default('IT').optional(),
  department_id: z.union([z.number(), z.string()]).optional().nullable(),
  role: z.enum(['Super Admin', 'IT Support']),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  password: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val) return true
        return val.length >= 8
      },
      {
        message: 'Password must be at least 8 characters (same as createsuperuser validation)',
      }
    )
    .refine(
      (val) => {
        if (!val) return true
        return !/^\d+$/.test(val)
      },
      {
        message: 'Password cannot be entirely numeric',
      }
    ),
  phone: z.string().optional(),
})

export type UserFormSchemaValues = z.infer<typeof userSchema>
