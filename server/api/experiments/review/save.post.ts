import { saveDecision } from "~~/server/lib/experimentReview"
import { experimentReviewSchema } from "~~/shared/types/Experiment.type"

export default defineEventHandler(async (event) => {
  const user = await authorizeUser(event, experimentAbilities.review)
  const decision = await readValidatedBody(event, experimentReviewSchema.parse)
  return saveDecision(user.id, decision, "IN_REVIEW")
})

defineRouteMeta({
  openAPI: {
    description: "Review an experiment in review. Two distinct non-author approvals publish it.",
    tags: ["Experiment"],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["experimentId", "version", "approve"],
            properties: {
              experimentId: { type: "string", format: "uuid" },
              version: { type: "string", format: "date-time" },
              approve: { type: "boolean" },
              comments: { type: "object", additionalProperties: { type: "string" } },
            },
          },
        },
      },
    },
    responses: {
      200: { description: "Decision saved with resulting experiment status" },
      400: { description: "Invalid decision or section" },
      401: { description: "Not logged in" },
      403: { description: "Unauthorized or own experiment" },
      404: { description: "Experiment not found" },
      409: { description: "Invalid status or already reviewed" },
    },
  },
})
