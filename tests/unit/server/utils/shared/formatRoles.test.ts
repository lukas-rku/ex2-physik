import { describe, expect, it } from "vitest"
import unit from "~~/shared/utils/formatRoles"

describe("Test shared formatRoles", async () => {
  it("formatRoles", () => {
    expect(unit({ role: "USER", isReviewer: false })).toBe("User")
    expect(unit({ role: "USER", isReviewer: true })).toBe("Reviewer")
    expect(unit({ role: "EDITOR", isReviewer: false })).toBe("Editor")
    expect(unit({ role: "EDITOR", isReviewer: true })).toBe("Reviewer, Editor")
    expect(unit({ role: "ADMIN", isReviewer: true })).toBe("Admin")
    expect(unit({ role: "ADMIN" })).toBe("Admin")
  })
})
