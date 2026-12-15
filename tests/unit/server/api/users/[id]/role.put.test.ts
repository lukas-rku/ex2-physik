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
      }), expect.anything())
    })

    it("sets role and reviewer status together", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "USER", isReviewer: false })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "EDITOR", isReviewer: true } })))
      expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { role: "EDITOR", isReviewer: true } }))
    })

    it("keeps the reviewer status on an allowed role change if not given", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "USER", isReviewer: true })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "EDITOR" } })))
      expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { role: "EDITOR", isReviewer: true } }))
    })

    it("requires a reason when revoking the reviewer role", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      await u.expectErrorObjectMatching(u.extendContext(context, { body: { role: "EDITOR", isReviewer: false } }), { statusCode: 400 })
    })

    it("sends only one notification when both roles are revoked", async () => {
      const createNotification = vi.fn()
      vi.stubGlobal("createNotification", createNotification)
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: true })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "USER", isReviewer: false })
      await endpoint(u.getEvent(u.extendContext(context, { body: { role: "USER", isReviewer: false, reason: "Inaktiv" } })))
      expect(createNotification).toHaveBeenCalledTimes(1)
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({
        title: "Editor- und Reviewer-Rolle entzogen",
        message: expect.stringContaining("Inaktiv"),
      }), expect.anything())
    })

    it("does not change the role if the notification fails", async () => {
      vi.stubGlobal("createNotification", vi.fn().mockRejectedValue(new Error("db down")))
      const transaction = prisma.$transaction
      // simulate a real transaction: changes are only kept if the callback succeeds
      let committed = false
      prisma.$transaction = (async (fn: (tx: unknown) => Promise<unknown>) => {
        const result = await fn(prisma)
        committed = true
        return result
      }) as unknown as typeof prisma.$transaction
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...data, role: "EDITOR", isReviewer: false })
      prisma.user.update = vi.fn().mockResolvedValue({ ...data, role: "USER" })
      await expect(endpoint(u.getEvent(u.extendContext(context, { body: { role: "USER", reason: "Inaktiv" } })))).rejects.toThrow("db down")
      expect(committed).toBe(false)
      prisma.$transaction = transaction
    })

    // reason is limited to 2000 characters, role and reviewer status must be valid
    u.testZodFail(context, [
      { body: { role: "USER", reason: "x".repeat(2001) } },
      { body: { role: "USER", isReviewer: "yes" } },
      { body: { role: "MODERATOR" } },
      { body: {} },
    ])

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
