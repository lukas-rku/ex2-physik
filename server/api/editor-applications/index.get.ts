import type { Prisma } from "@prisma/client"
import { authorize } from "~~/server/utils/authorization"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"
import { getPageMeta, getPaginationPrismaParam } from "~~/server/utils/pagination"
import { applicationTypes } from "~~/shared/schemas/editorApplication.schema"

const statuses: EditorApplicationStatus[] = ["PENDING", "APPROVED", "REJECTED"]

export default defineEventHandler(async (event) => {
  await authorize(event, editorApplicationAbilities.getAll)

  const query = getQuery(event)
  const status = statuses.find(s => s === query.status) ?? "PENDING"
  const type = applicationTypes.find(t => t === query.type)
  const where: Prisma.EditorApplicationWhereInput = { status, ...(type ? { type } : {}) }

  const total = await prisma.editorApplication.count({ where })
  const pageMeta = getPageMeta(event, total)

  const items = await prisma.editorApplication.findMany({
    ...getPaginationPrismaParam(pageMeta),
    where,
    orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, role: true, isReviewer: true } },
    },
  })

  return {
    items: items as EditorApplicationWithUser[],
    pagination: pageMeta,
  } as Page<EditorApplicationWithUser>
})

defineRouteMeta({
  openAPI: {
    description: "List editor and reviewer applications (admins only). Filter by status (defaults to PENDING) and optionally by type.",
    tags: ["EditorApplication"],
    parameters: [
      {
        name: "status",
        in: "query",
        required: false,
        schema: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] },
      },
      {
        name: "type",
        in: "query",
        required: false,
        schema: { type: "string", enum: ["EDITOR", "REVIEWER"] },
      },
    ],
    responses: {
      200: { description: "A page of editor applications" },
      401: { description: "Not logged in" },
      403: { description: "Not authorized" },
    },
  },
})
