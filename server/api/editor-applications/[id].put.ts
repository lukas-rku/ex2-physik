import { authorizeUser } from "~~/server/utils/authorization"
import { applicationTypeLabels, editorApplicationDecisionSchema } from "~~/shared/schemas/editorApplication.schema"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"
import { getIdPrismaWhereClause } from "~~/server/utils/prisma"

export default defineEventHandler(async (event) => {
  const admin = await authorizeUser(event, editorApplicationAbilities.put)
  const where = getIdPrismaWhereClause(event)
  const { status } = await readValidatedBody(event, editorApplicationDecisionSchema.parse)

  const application = await nullTo404(async () =>
    await prisma.editorApplication.findUnique({ where }),
  )

  if (application.status !== "PENDING") {
    throw createError({ status: 409, message: "Application has already been decided" })
  }

  const isReviewer = application.type === "REVIEWER"
  const label = applicationTypeLabels[application.type]

  // Decision, role change and notification are saved together or not at all
  const updated = await prisma.$transaction(async (tx) => {
    // Only decide if still pending: if two admins decide at the same time, only the first one wins
    const { count } = await tx.editorApplication.updateMany({
      where: { id: application.id, status: "PENDING" },
      data: { status, reviewedById: admin.id, isOpen: null },
    })
    if (count === 0) {
      throw createError({ status: 409, message: "Application has already been decided" })
    }

    if (status === "APPROVED") {
      if (isReviewer) {
        // The reviewer role is independent of the user role, admins are never reviewers
        await tx.user.updateMany({
          where: { id: application.userId, role: { not: "ADMIN" } },
          data: { isReviewer: true },
        })
      } else {
        // Only promote plain users, never demote an admin
        await tx.user.updateMany({
          where: { id: application.userId, role: "USER" },
          data: { role: "EDITOR" },
        })
      }
    }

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
    }, tx)

    return await tx.editorApplication.findUniqueOrThrow({ where: { id: application.id } })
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
