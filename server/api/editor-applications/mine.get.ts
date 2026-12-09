import { authorizeUser } from "~~/server/utils/authorization"
import { applicationTypes } from "~~/shared/schemas/editorApplication.schema"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"

export default defineEventHandler(async (event) => {
  const user = await authorizeUser(event, editorApplicationAbilities.getOwn)
  const query = getQuery(event)
  const type = applicationTypes.find(t => t === query.type) ?? "EDITOR"

  const application = await prisma.editorApplication.findFirst({
    where: { userId: user.id, type },
    orderBy: { createdAt: "desc" },
  })

  return (application ?? null) as EditorApplication | null
})

defineRouteMeta({
  openAPI: {
    description: "Get the latest application of the current user for the given type, or null if there is none",
    tags: ["EditorApplication"],
    parameters: [
      {
        name: "type",
        in: "query",
        required: false,
        schema: { type: "string", enum: ["EDITOR", "REVIEWER"], default: "EDITOR" },
      },
    ],
    responses: {
      200: { description: "The latest application or null" },
      401: { description: "Not logged in" },
    },
  },
})
