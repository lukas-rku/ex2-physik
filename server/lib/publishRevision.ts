import type { Prisma } from "@prisma/client"

/** Replace content, not the public record. The caller owns the review transaction. */
export async function publishRevision(tx: Prisma.TransactionClient, revisionId: string, originalId: string) {
  // Lock both records before moving relations, including concurrent FK inserts.
  await tx.$queryRaw`SELECT id FROM "Experiment" WHERE id IN (${originalId}, ${revisionId}) ORDER BY id FOR UPDATE`
  const original = await tx.experiment.findUniqueOrThrow({
    where: { id: originalId, status: "PUBLISHED" },
    select: {
      slug: true,
      sections: {
        where: { sectionsCritiques: { some: {} } },
        select: { id: true, experimentSectionId: true },
      },
    },
  })
  const revision = await tx.experiment.findUniqueOrThrow({
    where: { id: revisionId, revisionOfId: originalId, status: "IN_REVIEW" },
    include: {
      signs: { select: { id: true } },
      attributes: { select: { id: true } },
      sections: { select: { id: true, experimentSectionId: true } },
    },
  })

  // Keep old review feedback attached to the corresponding replacement section.
  for (const section of original.sections) {
    const replacement = revision.sections.find(s => s.experimentSectionId === section.experimentSectionId)
    if (!replacement) throw createError({ statusCode: 409, message: "Abschnitt mit Review-Hinweisen fehlt." })
    await tx.sectionCritique.updateMany({
      where: { sectionContentId: section.id },
      data: { sectionContentId: replacement.id },
    })
  }
  await tx.experimentSectionContent.deleteMany({ where: { experimentId: originalId } })
  // Moving whole sections keeps their file links, ordering and new critiques intact.
  const source = { experimentId: revisionId }
  const target = { experimentId: originalId }
  await tx.experimentSectionContent.updateMany({ where: source, data: target })
  await tx.comment.updateMany({ where: source, data: target })
  await tx.report.updateMany({ where: source, data: target })
  await tx.report.updateMany({ where: { ...target, seenByOwner: false }, data: { seenByOwner: true } })

  // Do not touch review timestamps: they identify which approval round a vote belongs to.
  await tx.$executeRaw`UPDATE "Review" SET "experimentId" = ${originalId} WHERE "experimentId" = ${revisionId}`

  // Prefer existing public ratings and favorite positions on user conflicts.
  await tx.rating.updateMany({
    where: { ...source, user: { ratings: { none: target } } },
    data: target,
  })
  await tx.favorite.updateMany({
    where: { ...source, user: { Favorite: { none: target } } },
    data: target,
  })
  const ratings = await tx.rating.aggregate({
    where: target, _count: true, _sum: { value: true }, _avg: { value: true },
  })
  await tx.experiment.update({
    where: { id: originalId },
    data: {
      name: revision.name,
      duration: revision.duration,
      userId: revision.userId,
      previewImageId: revision.previewImageId,
      signs: { set: revision.signs },
      attributes: { set: revision.attributes },
      ratingsCount: ratings._count,
      ratingsSum: ratings._sum.value ?? 0,
      ratingsAvg: ratings._avg.value ?? 0,
      changeRequest: null,
    },
  })
  await tx.experiment.delete({ where: { id: revisionId } })
  return original.slug
}
