import { describe, expectTypeOf, vi, it, expect, beforeEach } from "vitest"
import { pendingApplication, pendingReviewerApplication } from "./data"
import endpoint from "~~/server/api/editor-applications/[id].put"
import { users } from "~~/tests/helpers/auth"
import * as u from "~~/tests/helpers/utils"
import type { EndpointResult } from "~~/tests/helpers/utils"

describe("Api Route PUT /api/editor-applications/{id}", () => {
  const data = { ...pendingApplication, user: { role: "USER", isReviewer: false } }
  const expected: EditorApplication = { ...pendingApplication, status: "APPROVED", reviewedById: users.admin.id }
  const createNotification = vi.fn()
  vi.stubGlobal("createNotification", createNotification)

  const context = u.getTestContext({
    data,
    expected,
    endpoint,
    body: { status: "APPROVED" },
    params: { id: data.id },
    user: users.admin,
  })

  beforeEach(() => {
    prisma.editorApplication.findUnique = u.prismaMockResolvedCheckingWhereClause(data, u.checkWhereClauseId(data))
    prisma.editorApplication.update = vi.fn().mockResolvedValue(expected)
    prisma.user.update = vi.fn().mockResolvedValue({})
    createNotification.mockClear()
  })

  {
    expectTypeOf<EndpointResult<typeof endpoint>>().toEqualTypeOf<EditorApplication>()
    u.testSuccess(context)

    it("promotes the user to editor on approval", async () => {
      await endpoint(u.getEvent(context))
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: data.userId }, data: { role: "EDITOR" } })
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({
        userId: data.userId,
        type: "EDITOR_APPLICATION_APPROVED",
      }))
    })

    it("does not change the role on rejection", async () => {
      prisma.editorApplication.update = vi.fn().mockResolvedValue({ ...expected, status: "REJECTED" })
      await endpoint(u.getEvent(u.extendContext(context, { body: { status: "REJECTED" } })))
      expect(prisma.user.update).not.toHaveBeenCalled()
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "EDITOR_APPLICATION_REJECTED" }))
    })

    it("does not demote a user who is already admin", async () => {
      prisma.editorApplication.findUnique = vi.fn().mockResolvedValue({ ...data, user: { role: "ADMIN" } })
      await endpoint(u.getEvent(context))
      expect(prisma.user.update).not.toHaveBeenCalled()
    })

    it("marks the user as reviewer on approval of a reviewer application without changing the role", async () => {
      prisma.editorApplication.findUnique = vi.fn().mockResolvedValue({
        ...pendingReviewerApplication,
        user: { role: "EDITOR", isReviewer: false },
      })
      await endpoint(u.getEvent(context))
      expect(prisma.user.update).toHaveBeenCalledTimes(1)
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: data.userId }, data: { isReviewer: true } })
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "REVIEWER_APPLICATION_APPROVED" }))
    })

    it("notifies about a rejected reviewer application", async () => {
      prisma.editorApplication.findUnique = vi.fn().mockResolvedValue({
        ...pendingReviewerApplication,
        user: { role: "USER", isReviewer: false },
      })
      prisma.editorApplication.update = vi.fn().mockResolvedValue({ ...expected, status: "REJECTED" })
      await endpoint(u.getEvent(u.extendContext(context, { body: { status: "REJECTED" } })))
      expect(prisma.user.update).not.toHaveBeenCalled()
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "REVIEWER_APPLICATION_REJECTED" }))
    })

    it("rejects already decided applications", async () => {
      prisma.editorApplication.findUnique = vi.fn().mockResolvedValue({ ...data, status: "REJECTED" })
      await u.expectErrorObjectMatching(context, { statusCode: 409 })
      expect(prisma.editorApplication.update).not.toHaveBeenCalled()
    })

    u.testIdFails(context)
    u.testZodFail(context, [{ body: {} }, { body: { status: "PENDING" } }])

    // needs to be last, because it changes the user mock
    u.testAuthFail(context, [users.guest, users.user, users.editor])
  }
})
