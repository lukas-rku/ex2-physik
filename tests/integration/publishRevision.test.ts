import { randomUUID } from "node:crypto"
import { PrismaClient } from "@prisma/client"
import { expect, it, vi } from "vitest"
import save from "../../server/api/experiments/review/save.post"
import { getEvent } from "../helpers/utils"
import { users } from "../helpers/auth"
import { publishRevision } from "../../server/lib/publishRevision"

// TEST_DATABASE_URL must point to a PostgreSQL test DB with the current Prisma schema.
it.skipIf(!process.env.TEST_DATABASE_URL)("preserves the public experiment across rollback and repeated revisions", async () => {
  const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL })
  const slug = randomUUID()
  const rollback = new Error("Roll back test fixtures")
  try {
    await db.$transaction(async (tx) => {
      // Run the endpoint inside the rollback-only fixture transaction.
      vi.stubGlobal("prisma", {
        experiment: tx.experiment,
        $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
      })
      await tx.user.create({ data: { ...users.editor, email: `editor-${slug}@example.com` } })
      const [author, reader] = await Promise.all(["author", "reader"].map(name =>
        tx.user.create({ data: { name, email: `${name}-${slug}@example.com`, emailVerified: true } }),
      ))
      const userId = author!.id
      const section = await tx.experimentSection.create({ data: { name: slug, slug, order: -1000000 } })
      const file = await tx.file.create({ data: { path: slug, originalName: "image.png", mimeType: "image/png" } })
      const original = await tx.experiment.create({
        data: {
          name: "Original", slug, userId, duration: 1, status: "PUBLISHED", commentsEnabled: false,
          sections: { create: { experimentSectionId: section.id, text: "Old" } },
          ratings: { create: { userId, value: 5 } },
          Favorite: { create: { userId, category: "Optik", numberForSequence: 4 } },
          Report: { create: { userId, message: "Correction" } },
        },
        include: { sections: true },
      })
      const experimentId = original.id
      await tx.review.create({
        data: {
          experimentId, reviewerId: reader!.id, status: "COMPLETED",
          sectionsCritiques: { create: { sectionContentId: original.sections[0]!.id, critique: "Check" } },
        },
      })
      const comment = await tx.comment.create({
        data: { experimentId, userId, text: "Question", votes: { create: { userId: reader!.id } } },
      })
      await tx.comment.create({ data: { experimentId, userId: reader!.id, parentId: comment.id, text: "Reply" } })

      for (const n of [1, 2]) {
        const revision = await tx.experiment.create({
          data: {
            name: `Revision ${n}`, slug: `${slug}-${n}`, duration: n + 1, userId, status: "IN_REVIEW",
            revisionOfId: experimentId, previewImageId: file.id,
            sections: { create: {
              experimentSectionId: section.id, text: `Text ${n}`,
              files: { create: { fileId: file.id, order: n } },
            } },
            ratings: { create: [{ userId, value: 1 }, { userId: reader!.id, value: 3 }] },
            Favorite: { create: [{ userId }, { userId: reader!.id, category: "Lab" }] },
            reviews: { create: { reviewerId: reader!.id, status: "COMPLETED" } },
          },
        })
        const decide = (approve: boolean) => save(getEvent({
          user: users.editor, body: { experimentId: revision.id, approve, version: revision.updatedAt.toISOString() },
        }))
        await tx.$executeRaw`SAVEPOINT before_rejection`
        await decide(false)
        expect(await tx.experiment.findUnique({ where: { id: revision.id } })).toMatchObject({ status: "REJECTED" })
        expect(await tx.experiment.findUnique({ where: { id: experimentId } })).toMatchObject({
          name: n === 1 ? "Original" : "Revision 1", status: "PUBLISHED",
        })
        await tx.$executeRaw`ROLLBACK TO SAVEPOINT before_rejection`
        await tx.$executeRaw`SAVEPOINT before_publish`
        await publishRevision(tx, revision.id, experimentId)
        await tx.$executeRaw`ROLLBACK TO SAVEPOINT before_publish`
        expect(await tx.experiment.findUnique({ where: { id: experimentId } })).toMatchObject({
          name: n === 1 ? "Original" : "Revision 1", status: "PUBLISHED",
        })
        expect(await tx.experiment.findUnique({ where: { id: revision.id } })).not.toBeNull()

        expect(await decide(true)).toMatchObject({ status: "PUBLISHED" })
        expect(await tx.notification.count({
          where: { userId, type: "EXPERIMENT_PUBLISHED", link: `/experiments/${slug}` },
        })).toBe(n)
        const published = await tx.experiment.findUniqueOrThrow({
          where: { slug },
          include: {
            sections: { include: { files: true, sectionsCritiques: true } },
            comments: { include: { votes: true } }, Favorite: true, Report: true, reviews: true, ratings: true,
          },
        })
        expect(published).toMatchObject({
          id: experimentId, name: revision.name, status: "PUBLISHED", commentsEnabled: false,
          previewImageId: file.id, ratingsCount: 2, ratingsSum: 8, ratingsAvg: 4,
          sections: [{ text: `Text ${n}`, files: [{ fileId: file.id, order: n }], sectionsCritiques: [{ critique: "Check" }] }],
          Report: [{ message: "Correction", seenByOwner: true }],
        })
        expect(published.ratings).toHaveLength(2)
        expect(published.reviews).toHaveLength(2 * n + 1)
        expect(published.Favorite).toHaveLength(2)
        expect(published.Favorite.find(f => f.userId === userId)).toMatchObject({ category: "Optik", numberForSequence: 4 })
        expect(published.comments).toHaveLength(2)
        expect(published.comments.find(c => c.id === comment.id)?.votes).toHaveLength(1)
        expect(published.comments.find(c => c.text === "Reply")?.parentId).toBe(comment.id)
        expect(await tx.experiment.findUnique({ where: { id: revision.id } })).toBeNull()
      }
      throw rollback
    }, { timeout: 15000 })
  } catch (error) {
    if (error !== rollback) throw error
  } finally {
    vi.unstubAllGlobals()
    await db.$disconnect()
  }
}, 20000)
