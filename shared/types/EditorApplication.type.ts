import type { EditorApplicationStatus } from "@prisma/client"

export type { EditorApplicationStatus }

/**
 * An application of a user to become an editor.
 */
export interface EditorApplication {
  id: string
  userId: string
  motivation: string
  status: EditorApplicationStatus
  reviewedById: string | null
  createdAt: string | Date
  updatedAt: string | Date
}

/**
 * An editor application including basic info about the applicant (admin view).
 */
export interface EditorApplicationWithUser extends EditorApplication {
  user: {
    id: string
    name: string
    email: string
    role: UserRole
  }
}
