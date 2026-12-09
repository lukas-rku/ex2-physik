import { authorize } from "~~/server/utils/authorization"
import { userAbilities } from "~~/shared/utils/abilities"
import { getIdPrismaWhereClause } from "~~/server/utils/prisma"

export default defineEventHandler(async (event) => {
  // Admins only
  await authorize(event, userAbilities.put)
  const where = getIdPrismaWhereClause(event)
  const body = await readBody<{ role?: string, reason?: string }>(event)
  const newRole = body?.role as UserRole | undefined
  const reason = typeof body?.reason === "string" ? body.reason.trim() : ""
  const allowedRoles: UserRole[] = ["USER", "EDITOR", "ADMIN"]

  if (!newRole || !allowedRoles.includes(newRole)) {
    throw createError({ status: 400, message: "Invalid role" })
  }

  const target = await prisma.user.findUnique({ where })
  if (!target) {
    throw createError({ status: 404, message: "User not found" })
  }

  // Guard: prevent demoting the last remaining admin
  if (target.role === "ADMIN" && newRole !== "ADMIN") {
    const adminCount = await prisma.user.count({ where: { role: "ADMIN" } })
    if (adminCount === 1) {
      throw createError({ status: 400, message: "Cannot demote the last admin user" })
    }
  }

  // Demoting an editor to a user requires a reason, which is sent to the user
  const isEditorDemotion = target.role === "EDITOR" && newRole === "USER"
  if (isEditorDemotion && !reason) {
    throw createError({ status: 400, message: "A reason is required when demoting an editor" })
  }

  const updated = await prisma.user.update({ where, data: { role: newRole } })

  if (isEditorDemotion) {
    await createNotification({
      userId: updated.id,
      type: "EDITOR_ROLE_REVOKED",
      title: "Editor-Rolle entzogen",
      message: `Deine Rolle wurde von Editor zu User geändert. Begründung: ${reason}`,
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
    description: "Update a user's role",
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
              reason: { type: "string", description: "Required when demoting an editor to a user. Sent to the user as a notification." },
            },
            required: ["role"],
          },
        },
      },
    },
    responses: {
      200: { description: "Role updated" },
      400: { description: "Invalid input, missing reason for editor demotion or last admin demotion forbidden" },
      401: { description: "Unauthorized" },
      404: { description: "User not found" },
    },
  },
})
