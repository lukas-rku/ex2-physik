export default defineEventHandler(async (event) => {
  const user = await getUser(event)
  if (!user) {
    return {
      needsRevisionCount: 0,
      editorNotifications: 0,
      lastRejectedAt: null,
      editorLastUpdate: null,
      unreadCount: 0,
      lastNotificationAt: null,
    }
  }

  const [rejected, editorData, notificationsData] = await Promise.all([
    prisma.experiment.aggregate({
      where: { userId: user.id, status: "REJECTED" },
      _count: true,
      _max: { updatedAt: true },
    }),

    // Offene Reviews für Editoren
    user.role !== "USER"
      ? prisma.experiment.findMany({
          where: { status: "IN_REVIEW", userId: { not: user.id } },
          select: {
            updatedAt: true,
            reviews: {
              where: { reviewerId: user.id },
              orderBy: { updatedAt: "desc" },
              take: 1,
              select: { updatedAt: true, status: true },
            },
          },
        })
      : Promise.resolve([]),

    prisma.notification.aggregate({
      where: { userId: user.id, isRead: false },
      _count: true,
      _max: { createdAt: true },
    }),
  ])

  const relevantEditorTasks = filterPendingEditorTasks(user.id, editorData as EditorTask[])
  const taskTimestamps = relevantEditorTasks.map(e => new Date(e.updatedAt).getTime())

  return {
    needsRevisionCount: rejected._count,
    lastRejectedAt: rejected._max.updatedAt?.getTime() ?? undefined,

    editorNotifications: relevantEditorTasks.length,
    editorLastUpdate: taskTimestamps.length > 0
      ? Math.max(...taskTimestamps)
      : undefined,

    unreadCount: notificationsData._count,
    lastNotificationAt: notificationsData._max.createdAt?.getTime() ?? undefined,
  }
})

defineRouteMeta({
  openAPI: {
    summary: "Status-Check für Benachrichtigungen und Aufgaben",
    description: "Liefert Zählerstände und Zeitstempel für ungelesene Nachrichten, abgelehnte Versuche und (für Editoren) offene Reviews.",
    tags: ["Notifications"],
    responses: {
      200: {
        description: "Status-Zusammenfassung",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                needsRevisionCount: {
                  type: "integer",
                  description: "Anzahl der eigenen Versuche mit Status REJECTED",
                  example: 1,
                },
                lastRejectedAt: {
                  type: "number",
                  description: "Timestamp der letzten Ablehnung",
                  nullable: true,
                  example: 1715856000000,
                },
                editorNotifications: {
                  type: "integer",
                  description: "Anzahl der für den Mod relevanten offenen Reviews",
                  example: 3,
                },
                editorLastUpdate: {
                  type: "number",
                  description: "Timestamp des neuesten relevanten Review-Updates",
                  nullable: true,
                },
                unreadCount: {
                  type: "integer",
                  description: "Anzahl ungelesener Postfach-Nachrichten",
                  example: 5,
                },
                lastNotificationAt: {
                  type: "number",
                  description: "Timestamp der neuesten ungelesenen Nachricht",
                  nullable: true,
                },
              },
            },
          },
        },
      },
    },
  },
})
