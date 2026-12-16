import { authorize } from "~~/server/utils/authorization"
import { userAbilities } from "~~/shared/utils/abilities"
import { getIdPrismaWhereClause } from "~~/server/utils/prisma"
import { userRoleUpdateSchema } from "~~/shared/schemas/userRole.schema"

export default defineEventHandler(async (event) => {
  // Admins only
  await authorize(event, userAbilities.put)
  const where = getIdPrismaWhereClause(event)
  const body = await readValidatedBody(event, userRoleUpdateSchema.parse)
  const newRole = body.role
  const reason = body.reason ?? ""

  if (newRole === "ADMIN") {
    throw createError({ status: 403, message: "Cannot promote users to admin" })
  }

  const target = await prisma.user.findUnique({ where })
  if (!target) {
    throw createError({ status: 404, message: "User not found" })
  }

  // Prevent changing admin accounts
  if (target.role === "ADMIN") {
    throw createError({ status: 400, message: "Cannot demote an admin user" })
  }

  // Keep the current reviewer status if not given
  const newIsReviewer = body.isReviewer ?? target.isReviewer

  // Taking away the editor or reviewer role requires a reason, which is sent to the user
  const revokedRoles: string[] = []
  if (target.role === "EDITOR" && newRole === "USER") revokedRoles.push("Editor")
  if (target.isReviewer && !newIsReviewer) revokedRoles.push("Reviewer")
  if (revokedRoles.length > 0 && !reason) {
    throw createError({ status: 400, message: "A reason is required when revoking the editor or reviewer role" })
  }

  // Role change and notification are saved together or not at all
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.user.update({ where, data: { role: newRole, isReviewer: newIsReviewer } })

    if (revokedRoles.length > 0) {
      // One notification, even if both roles are revoked at once
      const label = revokedRoles.join("- und ")
      await createNotification({
        userId: result.id,
        type: revokedRoles.includes("Editor") ? "EDITOR_ROLE_REVOKED" : "REVIEWER_ROLE_REVOKED",
        title: `${label}-Rolle entzogen`,
        message: `Dir wurde die ${label}-Rolle entzogen. Begründung: ${reason}`,
        link: "/profile",
      }, tx)
    }
    return result
  })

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
    description: "Update a user's role and reviewer status. Admin accounts cannot be changed and users cannot be promoted to admin.",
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
              role: { type: "string", enum: ["USER", "EDITOR"] },
              isReviewer: { type: "boolean", description: "Whether the user is a reviewer. Defaults to the current status." },
              reason: { type: "string", description: "Max. 2000 characters. Required when the editor or reviewer role is taken away. Sent to the user as a notification." },
            },
            required: ["role"],
          },
        },
      },
    },
    responses: {
      200: { description: "Role updated" },
      400: { description: "Invalid input, missing or too long reason for editor/reviewer revocation, or admin demotion forbidden" },
      403: { description: "Admin promotion forbidden" },
      401: { description: "Unauthorized" },
      404: { description: "User not found" },
    },
  },
})
