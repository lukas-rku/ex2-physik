import { authorizeUser } from "~~/server/utils/authorization"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"

export default defineEventHandler(async (event) => {
  const user = await authorizeUser(event, editorApplicationAbilities.getOwn)

  const application = await prisma.editorApplication.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  })

  return (application ?? null) as EditorApplication | null
})

defineRouteMeta({
  openAPI: {
    description: "Get the latest editor application of the current user, or null if there is none",
    tags: ["EditorApplication"],
    responses: {
      200: { description: "The latest application or null" },
      401: { description: "Not logged in" },
    },
  },
})
