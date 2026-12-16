import { ExperimentStatus } from "@prisma/client"
import { publishRevision } from "~~/server/lib/publishRevision"
import { experimentReviewSchema } from "~~/shared/types"

export default defineEventHandler(async (event) => {
  await authorizeUser(event, experimentAbilities.review)

  const reviewContent = await readValidatedBody(
    event,
    body => experimentReviewSchema.parse(body),
  )

  const experiment = await prisma.experiment.findFirst({
    where: getSlugOrIdPrismaWhereClause(event),
  })

  if (!experiment) {
    throw createError({ status: 404, message: "Experiment not found!" })
  } else if (experiment.status !== ExperimentStatus.IN_REVIEW) {
    throw createError({ status: 400, message: "Experiment is not in review!" })
  }

  if (reviewContent.approve) {
    if (experiment.revisionOfId) {
      const originalId = experiment.revisionOfId
      await prisma.$transaction(tx => publishRevision(tx, experiment.id, originalId))
    } else {
      await prisma.experiment.update({
        where: { id: experiment.id },
        data: { status: "PUBLISHED" },
      })
    }
  } else {
    // Reject experiment with change request
    await prisma.experiment.update({
      where: { id: experiment.id },
      data: {
        status: "REJECTED",
        changeRequest: reviewContent.message,
      },
    })
  }
})

defineRouteMeta({
  openAPI: {
    description: "Approves or rejects an experiment",
    tags: ["Experiment"],
    parameters: [
      {
        name: "slug",
        in: "path",
        required: true,
        description: "The ID or slug of the experiment",
        schema: {
          type: "string",
          format: "uuid", // Format not for slug, how to document?
        },
      },
    ],
    requestBody: {
      description: "If the experiment is approved, it will be published. If it is rejected, a message must be provided.",
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              approve: { type: "boolean" },
              message: { type: "string" },
            },
            required: ["approve"],
          },
        },
      },
    },
    responses: {
      204: {
        description: "Experiment submitted successfully",
      },
      400: {
        description: "Invalid slug or ID",
      },
      401: {
        description: "No user is logged in",
      },
      403: {
        description: "Unauthorized",
      },
      404: {
        description: "Experiment not found",
      },
    },
  },
})
