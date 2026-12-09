import { authorizeUser } from "~~/server/utils/authorization"
import { editorApplicationSchema } from "~~/shared/schemas/editorApplication.schema"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"

export default defineEventHandler(async (event) => {
  const user = await authorizeUser(event, editorApplicationAbilities.post)
  const body = await readValidatedBody(event, editorApplicationSchema.parse)

  const pending = await prisma.editorApplication.findFirst({
    where: { userId: user.id, status: "PENDING" },
    select: { id: true },
  })
  if (pending) {
    throw createError({ status: 409, message: "There is already a pending application" })
  }

  const application = await prisma.editorApplication.create({
    data: {
      userId: user.id,
      motivation: body.motivation,
    },
  })

  await notifyAdmins({
    type: "EDITOR_APPLICATION_NEW",
    title: "Neue Editor-Bewerbung",
    message: `${user.name} hat sich als Editor beworben.`,
    link: "/admin/editor-applications",
  })

  return application as EditorApplication
})

defineRouteMeta({
  openAPI: {
    description: "Apply to become an editor. Only verified users with the role USER and without a pending application can apply.",
    tags: ["EditorApplication"],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["motivation"],
            properties: {
              motivation: { type: "string", description: "Why the user wants to become an editor (20-2000 characters)" },
            },
          },
        },
      },
    },
    responses: {
      200: { description: "Application created" },
      400: { description: "Invalid input" },
      401: { description: "Not logged in" },
      403: { description: "Not verified or already editor/admin" },
      409: { description: "There is already a pending application" },
    },
  },
})
