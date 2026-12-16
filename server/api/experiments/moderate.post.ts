import { saveDecision } from "~~/server/lib/experimentReview"
import { experimentRejectionSchema } from "~~/shared/types/Experiment.type"

export default defineEventHandler(async (event) => {
  const user = await authorizeUser(event, experimentAbilities.review)
  const rejection = await readValidatedBody(event, experimentRejectionSchema.parse)
  return saveDecision(user.id, rejection, "PUBLISHED")
})

defineRouteMeta({
  openAPI: {
    description: "Return a published experiment to its author for corrections. Only approve: false is accepted.",
    tags: ["Experiment"],
  },
})
