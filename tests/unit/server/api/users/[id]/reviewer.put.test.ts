import { describe, it, expect, expectTypeOf, vi, beforeEach } from "vitest"
import { detail } from "../data"
import endpoint from "~~/server/api/users/[id]/reviewer.put"
import { users } from "~~/tests/helpers/auth"
import * as u from "~~/tests/helpers/utils"
import type { EndpointResult } from "~~/tests/helpers/utils"

describe("Api Route PUT /api/users/{id}/reviewer", () => {
  const data = detail
  const expected = {
    id: data.id,
    name: data.name,
    email: data.email,
    role: data.role as UserRole,
    isReviewer: true,
  }
  const createNotification = vi.fn()
  vi.stubGlobal("createNotification", createNotification)

  const context = u.getTestContext({
    body: { isReviewer: true },
    expected,
    endpoint,
    params: { id: data.id },
    user: users.admin,
    data,
  })

  u.mockPrismaForIdPut(context, "user")

  beforeEach(() => {
    createNotification.mockClear()
  })

  {
    expectTypeOf<EndpointResult<typeof endpoint>>().toEqualTypeOf<typeof expected>()
    u.testSuccess(context)
    u.testIdFails(context)
    u.testZodFail(context, [{ body: {} }, { body: { isReviewer: "yes" } }])

    it("requires a reason when revoking the reviewer role", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, isReviewer: true })
      const c = u.extendContext(context, { body: { isReviewer: false } })
      await u.expectErrorObjectMatching(c, { statusCode: 400 })
      await u.expectErrorObjectMatching(u.extendContext(c, { body: { isReviewer: false, reason: "   " } }), { statusCode: 400 })
    })

    it("notifies the user with the reason when revoking the reviewer role", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, isReviewer: true })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, isReviewer: false })
      await endpoint(u.getEvent(u.extendContext(context, { body: { isReviewer: false, reason: "Inaktiv" } })))
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({
        userId: data.id,
        type: "REVIEWER_ROLE_REVOKED",
        message: expect.stringContaining("Inaktiv"),
      }))
    })

    // needs to be last, because it changes the user mock
    u.testAuthFail(context, [users.guest, users.user, users.editor])
  }
})
