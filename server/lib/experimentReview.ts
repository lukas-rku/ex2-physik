import type { z } from "zod"
import { createNotification } from "./createNotification"
import type { experimentReviewSchema } from "~~/shared/types/Experiment.type"

type Decision = z.infer<typeof experimentReviewSchema>

export function saveDecision(reviewerId: string, decision: Decision, expectedStatus: "IN_REVIEW" | "PUBLISHED") {
  const { experimentId, approve } = decision
  return prisma.$transaction(async (tx) => {
    // Serialize decisions for this experiment before reading its status or counting votes.
    await tx.$queryRaw`SELECT id FROM "Experiment" WHERE id = ${experimentId} FOR UPDATE`
    const experiment = await tx.experiment.findUnique({
      where: { id: experimentId },
      select: { name: true, slug: true, status: true, userId: true, updatedAt: true, revisionOfId: true },
    })
    if (!experiment) throw createError({ statusCode: 404, message: "Versuch nicht gefunden." })
    if (experiment.userId === reviewerId) {
      throw createError({ statusCode: 403, message: "Du kannst deinen eigenen Versuch nicht überprüfen." })
    }
    if (experiment.status !== expectedStatus || (approve && experiment.status !== "IN_REVIEW")) {
      throw createError({ statusCode: 409, message: "Der Versuch hat nicht mehr den erwarteten Status." })
    }

    if (new Date(decision.version).getTime() !== experiment.updatedAt.getTime()) {
      throw createError({ statusCode: 409, message: "Die Version hat sich geändert. Bitte neu laden." })
    }

    const approvals = expectedStatus === "IN_REVIEW"
      ? await tx.review.findMany({
        where: {
          experimentId,
          status: "COMPLETED",
          updatedAt: { gte: experiment.updatedAt },
          sectionsCritiques: { none: {} },
        },
        select: { reviewerId: true },
      })
      : []
    if (approvals.some(vote => vote.reviewerId === reviewerId)) {
      throw createError({ statusCode: 409, message: "Du hast diese Version bereits geprüft." })
    }

    const critiques = approve
      ? []
      : Object.entries(decision.comments ?? {})
          .map(([sectionContentId, text]) => ({ sectionContentId, critique: sanitizeHTML(text).trim() }))
          .filter(({ critique }) => critique && critique !== "<p></p>")
    if (critiques.length) {
      const count = await tx.experimentSectionContent.count({
        where: { experimentId, id: { in: critiques.map(c => c.sectionContentId) } },
      })
      if (count !== critiques.length) throw createError({ statusCode: 400, message: "Ungültiger Abschnitt." })
    }

    const now = new Date(Math.max(Date.now(), experiment.updatedAt.getTime()))
    await tx.review.create({
      data: {
        experimentId, reviewerId, status: "COMPLETED", updatedAt: now,
        ...(critiques.length && { sectionsCritiques: { create: critiques } }),
      },
    })

    // Keep the round boundary unchanged until a final decision is reached.
    if (approve && !approvals.some(vote => vote.reviewerId !== experiment.userId)) {
      return { success: true, status: "IN_REVIEW" as const, message: "Erste Bestätigung erhalten." }
    }

    const status = approve ? "PUBLISHED" : "REJECTED"
    await tx.experiment.update({
      where: { id: experimentId },
      data: { status, updatedAt: new Date(now.getTime() + 1) },
    })
    await tx.report.updateMany({ where: { experimentId, seenByOwner: false }, data: { seenByOwner: true } })
    if (approve && experiment.revisionOfId && experiment.userId) {
      await tx.experiment.delete({ where: { id: experiment.revisionOfId } })
    }
    if (experiment.userId) {
      await createNotification({
        userId: experiment.userId,
        type: approve ? "EXPERIMENT_PUBLISHED" : "EXPERIMENT_REJECTED",
        title: approve ? "Versuch veröffentlicht!" : "Versuch beanstandet",
        message: `Dein Versuch "${experiment.name}" wurde ${approve ? "veröffentlicht" : "beanstandet"}.`,
        link: approve ? `/experiments/${experiment.slug}` : `/experiments/edit/${experimentId}`,
      }, tx)
    }
    return { success: true, status, message: approve ? "Veröffentlicht." : "Beanstandet." }
  })
}
