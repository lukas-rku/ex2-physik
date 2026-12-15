import { authorizeUser } from "~~/server/utils/authorization"
import { applicationTypeLabels, editorApplicationSchema } from "~~/shared/schemas/editorApplication.schema"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, editorApplicationSchema.parse)
  const user = await authorizeUser(
    event,
    body.type === "REVIEWER" ? editorApplicationAbilities.postReviewer : editorApplicationAbilities.post,
  )

  const pending = await prisma.editorApplication.findFirst({
    where: { userId: user.id, type: body.type, status: "PENDING" },
    select: { id: true },
  })
  if (pending) {
    throw createError({ status: 409, message: "There is already a pending application" })
  }

  const label = applicationTypeLabels[body.type]

  // Application and admin notifications are saved together or not at all.
  // The unique constraint on (userId, type, isOpen) catches concurrent duplicate applications
  // that both passed the check above.
  const application = await catchPrismaUniqueError(() => prisma.$transaction(async (tx) => {
    const created = await tx.editorApplication.create({
      data: {
        userId: user.id,
        type: body.type,
        motivation: body.motivation,
      },
    })

    await notifyAdmins({
      type: body.type === "REVIEWER" ? "REVIEWER_APPLICATION_NEW" : "EDITOR_APPLICATION_NEW",
      title: `Neue ${label}-Bewerbung`,
      message: `${user.name} hat sich als ${label} beworben.`,
      link: "/admin/editor-applications",
    }, tx)

    return created
  }), "isOpen")

  if (application === "NOTUNIQUE") {
    throw createError({ status: 409, message: "There is already a pending application" })
  }

  return application as EditorApplication
})

defineRouteMeta({
  openAPI: {
    description: "Apply to become an editor or a reviewer. Editor: only verified users with the role USER. Reviewer: verified users that are not yet reviewer (editors included). Only one pending application per type.",
    tags: ["EditorApplication"],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["motivation"],
            properties: {
              type: { type: "string", enum: ["EDITOR", "REVIEWER"], default: "EDITOR" },
              motivation: { type: "string", description: "Why the user wants the role (20-2000 characters)" },
            },
          },
        },
      },
    },
    responses: {
      200: { description: "Application created" },
      400: { description: "Invalid input" },
      401: { description: "Not logged in" },
      403: { description: "Not verified or already has the requested role" },
      409: { description: "There is already a pending application" },
    },
  },
})
