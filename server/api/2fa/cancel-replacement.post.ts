import { getUserOrThrowError } from "~~/server/utils/auth"
import { ensure2faEnabledGlobally } from "~~/server/utils/twoFaHandler"
import { pendingTwofaSetup } from "~~/server/utils/twofa"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()
  await getUserOrThrowError(event)
  const pending = await pendingTwofaSetup(event)
  await pending.clear()
  return { cancelled: true }
})
