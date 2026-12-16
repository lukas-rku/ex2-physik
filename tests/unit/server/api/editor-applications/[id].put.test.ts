import { describe, expectTypeOf, vi, it, expect, beforeEach } from "vitest"
import { pendingApplication, pendingReviewerApplication } from "./data"
import endpoint from "~~/server/api/editor-applications/[id].put"
import { users } from "~~/tests/helpers/auth"
import * as u from "~~/tests/helpers/utils"
import type { EndpointResult } from "~~/tests/helpers/utils"

describe("Api Route PUT /api/editor-applications/{id}", () => {
  const data = pendingApplication
  const expected: EditorApplication = { ...pendingApplication, status: "APPROVED", reviewedById: users.admin.id }
  const createNotification = vi.fn()

  const context = u.getTestContext({
    data,
    expected,
    endpoint,
    body: { status: "APPROVED" },
    params: { id: data.id },
    user: users.admin,
  })

  beforeEach(() => {
    vi.stubGlobal("createNotification", createNotification)
    prisma.editorApplication.findUnique = u.prismaMockResolvedCheckingWhereClause(data, u.checkWhereClauseId(data))
    prisma.editorApplication.updateMany = vi.fn().mockResolvedValue({ count: 1 })
    prisma.editorApplication.findUniqueOrThrow = vi.fn().mockResolvedValue(expected)
    prisma.user.updateMany = vi.fn().mockResolvedValue({ count: 1 })
    createNotification.mockReset()
  })

  {
    expectTypeOf<EndpointResult<typeof endpoint>>().toEqualTypeOf<EditorApplication>()
    u.testSuccess(context)

    it("only decides applications that are still pending and closes them", async () => {
      await endpoint(u.getEvent(context))
      expect(prisma.editorApplication.updateMany).toHaveBeenCalledWith({
        where: { id: data.id, status: "PENDING" },
        data: { status: "APPROVED", reviewedById: users.admin.id, isOpen: null },
      })
    })

    it("promotes only plain users to editor on approval", async () => {
      await endpoint(u.getEvent(context))
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: data.userId, role: "USER" },
        data: { role: "EDITOR" },
      })
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({
        userId: data.userId,
        type: "EDITOR_APPLICATION_APPROVED",
      }), expect.anything())
    })

    it("does not change the role on rejection", async () => {
      await endpoint(u.getEvent(u.extendContext(context, { body: { status: "REJECTED" } })))
      expect(prisma.user.updateMany).not.toHaveBeenCalled()
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "EDITOR_APPLICATION_REJECTED" }), expect.anything())
    })

    it("marks non-admins as reviewer on approval of a reviewer application without changing the role", async () => {
      prisma.editorApplication.findUnique = vi.fn().mockResolvedValue(pendingReviewerApplication)
      await endpoint(u.getEvent(context))
      expect(prisma.user.updateMany).toHaveBeenCalledTimes(1)
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: data.userId, role: { not: "ADMIN" } },
        data: { isReviewer: true },
      })
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "REVIEWER_APPLICATION_APPROVED" }), expect.anything())
    })

    it("notifies about a rejected reviewer application", async () => {
      prisma.editorApplication.findUnique = vi.fn().mockResolvedValue(pendingReviewerApplication)
      await endpoint(u.getEvent(u.extendContext(context, { body: { status: "REJECTED" } })))
      expect(prisma.user.updateMany).not.toHaveBeenCalled()
      expect(createNotification).toHaveBeenCalledWith(expect.objectContaining({ type: "REVIEWER_APPLICATION_REJECTED" }), expect.anything())
    })

    it("rejects already decided applications", async () => {
      prisma.editorApplication.findUnique = vi.fn().mockResolvedValue({ ...data, status: "REJECTED" })
      await u.expectErrorObjectMatching(context, { statusCode: 409 })
      expect(prisma.editorApplication.updateMany).not.toHaveBeenCalled()
    })

    it("lets only one of two concurrent decisions win", async () => {
      // the application was still pending when read, but another admin decided it in the meantime
      prisma.editorApplication.updateMany = vi.fn().mockResolvedValue({ count: 0 })
      await u.expectErrorObjectMatching(context, { statusCode: 409 })
      expect(prisma.user.updateMany).not.toHaveBeenCalled()
      expect(createNotification).not.toHaveBeenCalled()
    })

    it("fails as a whole if the notification cannot be created", async () => {
      createNotification.mockRejectedValue(new Error("db down"))
      await expect(endpoint(u.getEvent(context))).rejects.toThrow("db down")
      expect(prisma.editorApplication.findUniqueOrThrow).not.toHaveBeenCalled()
    })

    u.testIdFails(context)
    u.testZodFail(context, [{ body: {} }, { body: { status: "PENDING" } }])

    // needs to be last, because it changes the user mock
    u.testAuthFail(context, [users.guest, users.user, users.editor])
  }
})
