import { describe, it, expect, expectTypeOf, vi } from "vitest"
import { detail } from "../data"
import endpoint from "~~/server/api/users/[id]/role.put"
import { users } from "~~/tests/helpers/auth"
import * as u from "~~/tests/helpers/utils"
import type { EndpointResult } from "~~/tests/helpers/utils"

describe("Api Route PUT /api/users/{id}", () => {
  const data = detail
  const newRole: UserRole = "EDITOR"
  const expected = {
    id: data.id,
    name: data.name,
    email: data.email,
    role: newRole as UserRole,
  }

  const context = u.getTestContext({
    body: { role: newRole },
    expected,
    endpoint,
    params: { id: data.id },
    user: users.admin,
    data,
  })

  u.mockPrismaForIdPut(context, "user")

  {
    expectTypeOf<EndpointResult<typeof endpoint>>().toEqualTypeOf<typeof expected>()
    u.testSuccess(context)
    u.testIdFails(context)
    u.testAuthFail(context, [users.guest, users.user, users.mod])

    it("prevents promoting a user to admin", async () => {
      prisma.user.update = vi.fn()
      const event = u.getEvent({
        ...context,
        body: { role: "ADMIN" },
      })

      await expect(endpoint(event)).rejects.toThrow("Cannot promote users to admin")
      expect(prisma.user.update).not.toHaveBeenCalled()
    })

    it("prevents demoting an admin even when other admins remain", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "ADMIN" })
      prisma.user.count = vi.fn().mockResolvedValueOnce(2)
      prisma.user.update = vi.fn()
      await expect(endpoint(u.getEvent(context))).rejects.toThrow("Cannot demote an admin user")
      expect(prisma.user.update).not.toHaveBeenCalled()
    })
  }
})
