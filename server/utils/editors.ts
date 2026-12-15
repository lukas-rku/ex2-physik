import { UserRole } from "@prisma/client"

/**
 * Fetches all IDs of editors and admins
 */
export async function getEditorIds(excludeId?: string | null): Promise<string[]> {
  const editors = await prisma.user.findMany({
    where: {
      role: { in: [UserRole.EDITOR, UserRole.ADMIN] },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  })

  return (editors || []).map(editor => editor.id)
}
