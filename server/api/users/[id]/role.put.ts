import { authorize } from "~~/server/utils/authorization"
import { userAbilities } from "~~/shared/utils/abilities"
import { getIdPrismaWhereClause } from "~~/server/utils/prisma"

export default defineEventHandler(async (event) => {
  // Admins only
  await authorize(event, userAbilities.put)
  const where = getIdPrismaWhereClause(event)
  const body = await readBody<{ role?: string, isReviewer?: unknown, reason?: string }>(event)
  const newRole = body?.role as UserRole | undefined
  const reason = typeof body?.reason === "string" ? body.reason.trim() : ""
  const allowedRoles: UserRole[] = ["USER", "EDITOR", "ADMIN"]

  if (!newRole || !allowedRoles.includes(newRole)) {
    throw createError({ status: 400, message: "Invalid role" })
  }
  if (body?.isReviewer !== undefined && typeof body.isReviewer !== "boolean") {
    throw createError({ status: 400, message: "Invalid isReviewer" })
  }

  const target = await prisma.user.findUnique({ where })
  if (!target) {
    throw createError({ status: 404, message: "User not found" })
  }

  // Admins are never reviewers. Otherwise keep the current reviewer status if not given.
  const newIsReviewer = newRole === "ADMIN" ? false : (body?.isReviewer as boolean | undefined) ?? target.isReviewer

  // Guard: prevent demoting the last remaining admin
  if (target.role === "ADMIN" && newRole !== "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } })
    if (adminCount === 1) {
      throw createError({ status: 400, message: "Cannot demote the last admin user" })
    }
  }

  // Taking away the editor or reviewer role requires a reason, which is sent to the user.
  // Promoting to admin is not a demotion, even if the reviewer flag is dropped.
  const isEditorDemotion = target.role === "EDITOR" && newRole === "USER"
  const isReviewerRevocation = target.isReviewer && !newIsReviewer && newRole !== "ADMIN"
  if ((isEditorDemotion || isReviewerRevocation) && !reason) {
    throw createError({ status: 400, message: "A reason is required when revoking the editor or reviewer role" })
  }

  const updated = await prisma.user.update({ where, data: { role: newRole, isReviewer: newIsReviewer } })

  if (isEditorDemotion) {
    await createNotification({
      userId: updated.id,
      type: "EDITOR_ROLE_REVOKED",
      title: "Editor-Rolle entzogen",
      message: `Dir wurde die Editor-Rolle entzogen. Begründung: ${reason}`,
      link: "/profile",
    })
  }
  if (isReviewerRevocation) {
    await createNotification({
      userId: updated.id,
      type: "REVIEWER_ROLE_REVOKED",
      title: "Reviewer-Rolle entzogen",
      message: `Dir wurde die Reviewer-Rolle entzogen. Begründung: ${reason}`,
      link: "/profile",
    })
  }

  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    role: updated.role as UserRole,
    isReviewer: updated.isReviewer,
  }
})

defineRouteMeta({
  openAPI: {
    description: "Update a user's role and reviewer status. Admins are never reviewers.",
    tags: ["User"],
    parameters: [
      {
        name: "id",
        in: "path",
        required: true,
        description: "The ID of the user",
        schema: { type: "string", format: "uuid" },
      },
    ],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              role: { type: "string", enum: ["USER", "EDITOR", "ADMIN"] },
              isReviewer: { type: "boolean", description: "Whether the user is a reviewer. Defaults to the current status, always false for admins." },
              reason: { type: "string", description: "Required when the editor or reviewer role is taken away. Sent to the user as a notification." },
            },
            required: ["role"],
          },
        },
      },
    },
    responses: {
      200: { description: "Role updated" },
      400: { description: "Invalid input, missing reason for editor/reviewer revocation or last admin demotion forbidden" },
      401: { description: "Unauthorized" },
      404: { description: "User not found" },
    },
  },
})
