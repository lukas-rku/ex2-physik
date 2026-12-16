import { beforeEach, describe, expect, it, vi } from "vitest"
import { users } from "~~/tests/helpers/auth"
import { getEvent } from "~~/tests/helpers/utils"
import save from "~~/server/api/experiments/review/save.post"
import moderate from "~~/server/api/experiments/moderate.post"

const experimentId = "59851b27-00b1-42b1-917b-59400f78e429"
const sectionId = "1dad47dc-b1c3-4611-a72c-72a91d3926ec"
const experiment = {
  status: "IN_REVIEW", userId: users.user.id, updatedAt: new Date(),
  name: "Versuch", slug: "versuch", revisionOfId: null,
}
const request = (approve = true) => getEvent({ user: users.editor, body: { experimentId, version: experiment.updatedAt.toISOString(), approve } })

describe("Experiment decisions", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prisma.experiment.findUnique = vi.fn().mockResolvedValue(experiment)
    prisma.review.findMany = vi.fn().mockResolvedValue([])
    prisma.review.create = vi.fn().mockResolvedValue({})
    prisma.$queryRaw = vi.fn().mockResolvedValue([])
  })

  it.each([users.guest, users.user])("denies unauthorized users", async (user) => {
    await expect(save(getEvent({ user, body: { experimentId, version: experiment.updatedAt.toISOString(), approve: true } }))).rejects.toThrow()
    expect(prisma.$queryRaw).not.toHaveBeenCalled()
  })

  it("rejects non-boolean decisions", async () => {
    await expect(save(getEvent({ user: users.editor, body: { experimentId, version: experiment.updatedAt.toISOString(), approve: "false" } }))).rejects.toThrow()
    expect(prisma.$queryRaw).not.toHaveBeenCalled()
  })

  it.each(["DRAFT", "REJECTED", "PUBLISHED"])("refuses reviews of %s", async (status) => {
    prisma.experiment.findUnique = vi.fn().mockResolvedValue({ ...experiment, status })
    await expect(save(request())).rejects.toMatchObject({ statusCode: 409 })
    await expect(save(request(false))).rejects.toMatchObject({ statusCode: 409 })
    expect(prisma.review.create).not.toHaveBeenCalled()
  })

  it("rejects decisions from an older round", async () => {
    prisma.experiment.findUnique = vi.fn().mockResolvedValue({ ...experiment, updatedAt: new Date(experiment.updatedAt.getTime() + 1) })
    await expect(save(request())).rejects.toMatchObject({ statusCode: 409 })
    expect(prisma.review.create).not.toHaveBeenCalled()
  })

  it("prevents self-review", async () => {
    prisma.experiment.findUnique = vi.fn().mockResolvedValue({ ...experiment, userId: users.editor.id })
    await expect(save(request())).rejects.toMatchObject({ statusCode: 403 })
  })

  it("keeps the first vote in the current round without notifying", async () => {
    await expect(save(request())).resolves.toMatchObject({ status: "IN_REVIEW" })
    expect(prisma.review.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ experimentId, updatedAt: { gte: experiment.updatedAt } }),
    }))
    expect(prisma.experiment.update).not.toHaveBeenCalled()
    expect(prisma.notification.create).not.toHaveBeenCalled()
  })

  it("rechecks votes after acquiring the lock for two concurrent requests", async () => {
    let release!: () => void
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    prisma.$queryRaw = vi.fn().mockResolvedValueOnce([]).mockReturnValueOnce(pending)
    prisma.review.findMany = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ reviewerId: users.editor.id }])
    const first = save(request())
    const second = save(request())
    await first
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2)
    expect(prisma.review.findMany).toHaveBeenCalledTimes(1)
    release()
    await expect(second).rejects.toMatchObject({ statusCode: 409 })
    expect(prisma.review.create).toHaveBeenCalledTimes(1)
  })

  it("publishes on a different reviewer's approval", async () => {
    prisma.review.findMany = vi.fn().mockResolvedValue([{ reviewerId: users.admin.id }])
    await expect(save(request())).resolves.toMatchObject({ status: "PUBLISHED" })
    expect(prisma.notification.create).toHaveBeenCalledTimes(1)
  })

  it("closes the round on rejection and saves section feedback", async () => {
    prisma.experimentSectionContent.count = vi.fn().mockResolvedValue(1)
    const body = { experimentId, version: experiment.updatedAt.toISOString(), approve: false, comments: { [sectionId]: "Korrektur" } }
    await expect(save(getEvent({ user: users.editor, body }))).resolves.toMatchObject({ status: "REJECTED" })
    expect(prisma.review.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ sectionsCritiques: { create: [{ sectionContentId: sectionId, critique: "Korrektur" }] } }),
    }))
    expect(prisma.notification.create).toHaveBeenCalledTimes(1)
  })

  it("propagates notification failure through the transaction client", async () => {
    const notify = vi.fn().mockRejectedValue(new Error("notification failed"))
    const transaction = vi.spyOn(prisma, "$transaction").mockImplementationOnce(async (run) => {
      return run({ ...prisma, notification: { ...prisma.notification, create: notify } })
    })
    try {
      await expect(save(request(false))).rejects.toThrow("notification failed")
      expect(notify).toHaveBeenCalledTimes(1)
      expect(prisma.notification.create).not.toHaveBeenCalled()
    } finally {
      transaction.mockRestore()
    }
  })

  it("allows moderation only for published experiments and never approves", async () => {
    await expect(moderate(request(false))).rejects.toMatchObject({ statusCode: 409 })
    prisma.experiment.findUnique = vi.fn().mockResolvedValue({ ...experiment, status: "PUBLISHED" })
    await expect(moderate(request())).rejects.toThrow()
    await expect(moderate(request(false))).resolves.toMatchObject({ status: "REJECTED" })
  })
})
