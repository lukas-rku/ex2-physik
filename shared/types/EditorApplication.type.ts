import type { ApplicationType, EditorApplicationStatus } from "@prisma/client"

export type { ApplicationType, EditorApplicationStatus }

/**
 * An application of a user to become an editor or a reviewer.
 */
export interface EditorApplication {
  id: string
  userId: string
  type: ApplicationType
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
    isReviewer: boolean
  }
}
