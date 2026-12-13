import { getUserOrThrowError } from "~~/server/utils/auth"
import { pendingRegeneratedRecoveries, regeneratedRecoveriesCookie } from "~~/server/utils/twofa"
import { ensure2faEnabledGlobally } from "~~/server/utils/twoFaHandler"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()
  await getUserOrThrowError(event)
  const body = await readBody<{ saved?: boolean, batchId?: string }>(event)
  if (body?.saved !== true || typeof body.batchId !== "string" || !body.batchId) {
    throw createError({ statusCode: 400, statusMessage: "Confirmation required" })
  }
  if (getCookie(event, regeneratedRecoveriesCookie)) {
    const pending = await pendingRegeneratedRecoveries(event)
    // A stale tab must not dismiss a newer batch.
    if (pending.data.batchId && pending.data.batchId !== body.batchId) {
      throw createError({ statusCode: 409, statusMessage: "Recovery codes changed" })
    }
    // Discard the display copy without invalidating the active codes.
    await pending.clear()
  }
  return { confirmed: true }
})
