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
    isReviewer: data.isReviewer,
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
  prisma.user.count = vi.fn().mockResolvedValue(1) // for last-admin guard

  {
    expectTypeOf<EndpointResult<typeof endpoint>>().toEqualTypeOf<typeof expected>()
    u.testSuccess(context)
    u.testIdFails(context)
    u.testAuthFail(context, [users.guest, users.user, users.editor])

    it("requires a reason when demoting an editor", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "EDITOR" })
      const c = u.extendContext(context, { body: { role: "USER" } })
      await u.expectErrorObjectMatching(c, { statusCode: 400 })
      await u.expectErrorObjectMatching(u.extendContext(c, { body: { reason: "   " } }), { statusCode: 400 })
    })

    it("notifies a demoted editor with the reason", async () => {
      const createNotification = vi.fn()
      vi.stubGlobal("createNotification", createNotification)
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "EDITOR" })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "USER" })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "USER", reason: "Inaktiv" } })))
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({
        userId: data.id,
        type: "EDITOR_ROLE_REVOKED",
        message: expect.stringContaining("Inaktiv"),
      }))
    })

    it("sets role and reviewer status together", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "USER", isReviewer: false })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "EDITOR", isReviewer: true } })))
      expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { role: "EDITOR", isReviewer: true } }))
    })

    it("keeps the reviewer status if not given and drops it for admins", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "USER", isReviewer: true })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "EDITOR" } })))
      expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { role: "EDITOR", isReviewer: true } }))

      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "ADMIN", isReviewer: false })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "ADMIN", isReviewer: true } })))
      expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { role: "ADMIN", isReviewer: false } }))
    })

    it("requires a reason when revoking the reviewer role", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      await u.expectErrorObjectMatching(u.extendContext(context, { body: { role: "EDITOR", isReviewer: false } }), { statusCode: 400 })
    })

    it("notifies about both revoked roles", async () => {
      const createNotification = vi.fn()
      vi.stubGlobal("createNotification", createNotification)
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "USER", isReviewer: false })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "USER", isReviewer: false, reason: "Inaktiv" } })))
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "EDITOR_ROLE_REVOKED" }))
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "REVIEWER_ROLE_REVOKED" }))
    })

    it("rejects an invalid reviewer status", async () => {
      await u.expectErrorObjectMatching(u.extendContext(context, { body: { role: "USER", isReviewer: "yes" } }), { statusCode: 400 })
    })

    it("prevents demoting last admin", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "ADMIN" })
      prisma.user.count = vi.fn().mockResolvedValueOnce(1)
      await expect(endpoint(u.getEvent(context))).rejects.toThrow("Cannot demote the last admin user")
    })
  }
})
