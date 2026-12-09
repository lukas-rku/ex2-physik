import { v4 as uuidv4 } from "uuid"
import { users } from "~~/tests/helpers/auth"

/**
 * A pending editor application of the default test user
 */
export const pendingApplication: EditorApplication = {
  id: uuidv4(),
  userId: users.user.id,
  type: "EDITOR",
  motivation: "Ich möchte gerne beim Prüfen von Versuchen helfen.",
  status: "PENDING",
  reviewedById: null,
  createdAt: new Date("2026-12-01T10:00:00Z"),
  updatedAt: new Date("2026-12-01T10:00:00Z"),
}

/**
 * A pending reviewer application of the default test user
 */
export const pendingReviewerApplication: EditorApplication = {
  ...pendingApplication,
  id: uuidv4(),
  type: "REVIEWER",
}
