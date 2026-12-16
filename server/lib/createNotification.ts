import type { NotificationType, Prisma } from "@prisma/client"

/** Prisma client or transaction client, to create notifications in the same transaction as other changes */
type Db = Prisma.TransactionClient

interface CreateNotificationOptions {
  userId: string
  type: NotificationType
  title: string
  message: string
  link?: string
  reportId?: string
}

/**
 * Creates a notification for a specific user.
 * Pass a transaction client to create it atomically with other changes.
 */
export async function createNotification(options: CreateNotificationOptions, db: Db = prisma) {
  return db.notification.create({
    data: {
      userId: options.userId,
      type: options.type,
      title: options.title,
      message: options.message,
      link: options.link,
      reportId: options.reportId,
    },
  })
}

/**
 * Creates notifications for all editors and admins.
 */
export async function notifyEditors(
  options: Omit<CreateNotificationOptions, "userId"> & { excludeId?: string },
) {
  const editorIds = await getEditorIds(options.excludeId)

  if (editorIds.length === 0) return

  await prisma.notification.createMany({
    data: editorIds.map(id => ({
      userId: id,
      type: options.type,
      title: options.title,
      message: options.message,
      link: options.link,
      reportId: options.reportId,
    })),
  })
}

/**
 * Creates notifications for all admins.
 * Pass a transaction client to create them atomically with other changes.
 */
export async function notifyAdmins(
  options: Omit<CreateNotificationOptions, "userId">,
  db: Db = prisma,
) {
  const admins = await db.user.findMany({
    where: { role: "ADMIN" },
    select: { id: true },
  })

  if (admins.length === 0) return

  await db.notification.createMany({
    data: admins.map(admin => ({
      userId: admin.id,
      type: options.type,
      title: options.title,
      message: options.message,
      link: options.link,
    })),
  })
}
