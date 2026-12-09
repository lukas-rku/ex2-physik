import { v4 as uuidv4 } from "uuid"

/**
 * A collection of user objects for testing purposes.
 */
export const users = {
  user: {
    id: uuidv4(),
    name: "User",
    role: "USER",
    isReviewer: false,
    email: "user@test.test",
    emailVerified: true,
  },
  user2: {
    id: uuidv4(),
    name: "User2",
    role: "USER",
    isReviewer: false,
    email: "user2@test.test",
    emailVerified: true,
  },
  editor: {
    id: uuidv4(),
    name: "Editor",
    role: "EDITOR",
    isReviewer: false,
    email: "editor@test.test",
    emailVerified: true,
  },
  admin: {
    id: uuidv4(),
    name: "Admin",
    role: "ADMIN",
    isReviewer: false,
    email: "admin@test.test",
    emailVerified: true,
  },
  unverified: {
    id: uuidv4(),
    name: "Unverified",
    role: "USER",
    isReviewer: false,
    email: "unverified@test.test",
    emailVerified: false,
  },
  guest: null,
} satisfies Record<string, UserDetail | null>
