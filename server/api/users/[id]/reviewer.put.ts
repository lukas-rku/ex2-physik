import { z } from "zod"
import { authorize } from "~~/server/utils/authorization"
import { userAbilities } from "~~/shared/utils/abilities"
import { getIdPrismaWhereClause } from "~~/server/utils/prisma"

const bodySchema = z.object({
  isReviewer: z.boolean(),
  reason: z.string().trim().optional(),
})

export default defineEventHandler(async (event) => {
  // Admins only
  await authorize(event, userAbilities.put)
  const where = getIdPrismaWhereClause(event)
  const { isReviewer, reason } = await readValidatedBody(event, bodySchema.parse)

  const target = await nullTo404(async () => await prisma.user.findUnique({ where }))

  // Revoking the reviewer role requires a reason, which is sent to the user
  const isRevocation = target.isReviewer && !isReviewer
  if (isRevocation && !reason) {
    throw createError({ status: 400, message: "A reason is required when revoking the reviewer role" })
  }

  const updated = await prisma.user.update({ where, data: { isReviewer } })

  if (isRevocation) {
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
    description: "Grant or revoke the reviewer role of a user (admins only). Independent of the user's role.",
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
              isReviewer: { type: "boolean" },
              reason: { type: "string", description: "Required when revoking the reviewer role. Sent to the user as a notification." },
            },
            required: ["isReviewer"],
          },
        },
      },
    },
    responses: {
      200: { description: "Reviewer role updated" },
      400: { description: "Invalid input or missing reason for revocation" },
      401: { description: "Unauthorized" },
      404: { description: "User not found" },
    },
  },
})
