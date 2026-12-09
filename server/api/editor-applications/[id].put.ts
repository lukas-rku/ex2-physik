import { authorizeUser } from "~~/server/utils/authorization"
import { editorApplicationDecisionSchema } from "~~/shared/schemas/editorApplication.schema"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"
import { getIdPrismaWhereClause } from "~~/server/utils/prisma"

export default defineEventHandler(async (event) => {
  const admin = await authorizeUser(event, editorApplicationAbilities.put)
  const where = getIdPrismaWhereClause(event)
  const { status } = await readValidatedBody(event, editorApplicationDecisionSchema.parse)

  const application = await nullTo404(async () =>
    await prisma.editorApplication.findUnique({
      where,
      include: { user: { select: { role: true } } },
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
    // Only promote plain users, never demote an admin
    if (status === "APPROVED" && application.user.role === "USER") {
      await tx.user.update({
        where: { id: application.userId },
        data: { role: "EDITOR" },
      })
    }
    return result
  })

  await createNotification({
    userId: application.userId,
    ...(status === "APPROVED"
      ? {
          type: "EDITOR_APPLICATION_APPROVED",
          title: "Editor-Bewerbung angenommen",
          message: "Deine Bewerbung als Editor wurde angenommen. Du kannst jetzt Versuche überprüfen.",
        }
      : {
          type: "EDITOR_APPLICATION_REJECTED",
          title: "Editor-Bewerbung abgelehnt",
          message: "Deine Bewerbung als Editor wurde leider abgelehnt.",
        }),
    link: "/profile",
  })

  return updated as EditorApplication
})

defineRouteMeta({
  openAPI: {
    description: "Approve or reject an editor application (admins only). Approving sets the user's role to EDITOR.",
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
