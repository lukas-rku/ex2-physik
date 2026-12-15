import { describe, expectTypeOf, vi, it, expect, beforeEach } from "vitest"
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library"
import { pendingApplication, pendingReviewerApplication } from "./data"
import endpoint from "~~/server/api/editor-applications/index.post"
import { users } from "~~/tests/helpers/auth"
import * as u from "~~/tests/helpers/utils"
import type { EndpointResult } from "~~/tests/helpers/utils"

describe("Api Route POST /api/editor-applications", () => {
  const data = pendingApplication
  const expected = data
  const notifyAdmins = vi.fn()

  const context = u.getTestContext({
    data,
    expected,
    endpoint,
    body: { motivation: data.motivation },
    user: users.user,
  })

  beforeEach(() => {
    prisma.editorApplication.findFirst = vi.fn().mockResolvedValue(null)
    prisma.editorApplication.create = vi.fn().mockResolvedValue(data)
    notifyAdmins.mockClear()
    vi.stubGlobal("notifyAdmins", notifyAdmins)
  })

  {
    expectTypeOf<EndpointResult<typeof endpoint>>().toEqualTypeOf<EditorApplication>()
    u.testSuccess(context)

    it("notifies admins", async () => {
      await endpoint(u.getEvent(context))
      expect(notifyAdmins).toHaveBeenCalledWith(expect.objectContaining({ type: "EDITOR_APPLICATION_NEW" }), expect.anything())
    })

    it("rejects a second pending application", async () => {
      prisma.editorApplication.findFirst = vi.fn().mockResolvedValue({ id: data.id })
      await u.expectErrorObjectMatching(context, { statusCode: 409 })
      expect(prisma.editorApplication.create).not.toHaveBeenCalled()
    })

    it("rejects a concurrent duplicate application through the unique constraint", async () => {
      prisma.editorApplication.create = vi.fn().mockRejectedValue(new PrismaClientKnownRequestError(
        "Unique constraint failed",
        { code: "P2002", clientVersion: "test", meta: { target: ["userId", "type", "isOpen"] } },
      ))
      await u.expectErrorObjectMatching(context, { statusCode: 409 })
      expect(notifyAdmins).not.toHaveBeenCalled()
    })

    u.testZodFail(context, [
      { body: {} },
      { body: { motivation: "zu kurz" } },
      { body: { motivation: "x".repeat(2001) } },
    ])

    // needs to be last, because it changes the user mock
    u.testAuthFail(context, [users.guest, users.unverified, users.editor, users.admin])
  }
})

describe("Api Route POST /api/editor-applications (reviewer)", () => {
  const data = pendingReviewerApplication
  const expected = data
  const notifyAdmins = vi.fn()

  const context = u.getTestContext({
    data,
    expected,
    endpoint,
    body: { type: "REVIEWER", motivation: data.motivation },
    user: users.editor,
  })

  beforeEach(() => {
    prisma.editorApplication.findFirst = vi.fn().mockResolvedValue(null)
    prisma.editorApplication.create = vi.fn().mockResolvedValue(data)
    notifyAdmins.mockClear()
    vi.stubGlobal("notifyAdmins", notifyAdmins)
  })

  {
    u.testSuccess(context)

    it("allows plain users to apply as reviewer", async () => {
      await endpoint(u.getEvent(u.extendContext(context, { user: users.user })))
      expect(prisma.editorApplication.create).toHaveBeenCalled()
    })

    it("checks for pending applications of the same type only", async () => {
      await endpoint(u.getEvent(context))
      expect(prisma.editorApplication.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: { userId: users.editor.id, type: "REVIEWER", status: "PENDING" },
      }))
      expect(prisma.editorApplication.create).toHaveBeenCalledWith({
        data: { userId: users.editor.id, type: "REVIEWER", motivation: data.motivation },
      })
      expect(notifyAdmins).toHaveBeenCalledWith(expect.objectContaining({ type: "REVIEWER_APPLICATION_NEW" }), expect.anything())
    })

    u.testZodFail(context, [{ body: { type: "ADMIN", motivation: data.motivation } }])

    // needs to be last, because it changes the user mock
    u.testAuthFail(context, [
      users.guest,
      users.unverified,
      users.admin,
      { ...users.editor, isReviewer: true },
    ])
  }
})
