import { authorizeUser } from "~~/server/utils/authorization"
import { applicationTypeLabels, editorApplicationDecisionSchema } from "~~/shared/schemas/editorApplication.schema"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"
import { getIdPrismaWhereClause } from "~~/server/utils/prisma"

export default defineEventHandler(async (event) => {
  const admin = await authorizeUser(event, editorApplicationAbilities.put)
  const where = getIdPrismaWhereClause(event)
  const { status } = await readValidatedBody(event, editorApplicationDecisionSchema.parse)

  const application = await nullTo404(async () =>
    await prisma.editorApplication.findUnique({
      where,
      include: { user: { select: { role: true, isReviewer: true } } },
    }),
  )

  if (application.status !== "PENDING") {
    throw createError({ status: 409, message: "Application has already been decided" })
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.editorApplication.update({
      where,
      data: { status, reviewedById: admin.id },
    })
    if (status === "APPROVED") {
      if (application.type === "REVIEWER") {
        // The reviewer role is independent of the user role, admins are never reviewers
        if (!application.user.isReviewer && application.user.role !== "ADMIN") {
          await tx.user.update({
            where: { id: application.userId },
            data: { isReviewer: true },
          })
        }
      } else if (application.user.role === "USER") {
        // Only promote plain users, never demote an admin
        await tx.user.update({
          where: { id: application.userId },
          data: { role: "EDITOR" },
        })
      }
    }
    return result
  })

  const isReviewer = application.type === "REVIEWER"
  const label = applicationTypeLabels[application.type]
  await createNotification({
    userId: application.userId,
    ...(status === "APPROVED"
      ? {
          type: isReviewer ? "REVIEWER_APPLICATION_APPROVED" : "EDITOR_APPLICATION_APPROVED",
          title: `${label}-Bewerbung angenommen`,
          message: isReviewer
            ? "Deine Bewerbung als Reviewer wurde angenommen."
            : "Deine Bewerbung als Editor wurde angenommen. Du kannst jetzt Versuche überprüfen.",
        }
      : {
          type: isReviewer ? "REVIEWER_APPLICATION_REJECTED" : "EDITOR_APPLICATION_REJECTED",
          title: `${label}-Bewerbung abgelehnt`,
          message: `Deine Bewerbung als ${label} wurde leider abgelehnt.`,
        }),
    link: "/profile",
  })

  return updated as EditorApplication
})

defineRouteMeta({
  openAPI: {
    description: "Approve or reject an editor or reviewer application (admins only). Approving an editor application sets the user's role to EDITOR, approving a reviewer application marks the user as reviewer.",
    tags: ["EditorApplication"],
    parameters: [
      {
        name: "id",
        in: "path",
        required: true,
        description: "The ID of the application",
        schema: { type: "string", format: "uuid" },
      },
    ],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["status"],
            properties: { status: { type: "string", enum: ["APPROVED", "REJECTED"] } },
          },
        },
      },
    },
    responses: {
      200: { description: "Application updated" },
      400: { description: "Invalid input" },
      401: { description: "Not logged in" },
      403: { description: "Not authorized" },
      404: { description: "Application not found" },
      409: { description: "Application has already been decided" },
    },
  },
})
