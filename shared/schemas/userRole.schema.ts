import { z } from "zod"

export const ROLE_REVOCATION_REASON_MAX = 2000

/**
 * Schema for changing the role and reviewer status of a user (admins only).
 * Promoting to admin is not allowed, so ADMIN is only accepted to reject it with a clear error.
 */
export const userRoleUpdateSchema = z.object({
  role: z.enum(["USER", "EDITOR", "ADMIN"]),
  isReviewer: z.boolean().optional(),
  reason: z.string()
    .trim()
    .max(ROLE_REVOCATION_REASON_MAX, `Die Begründung darf höchstens ${ROLE_REVOCATION_REASON_MAX} Zeichen lang sein`)
    .optional(),
})
