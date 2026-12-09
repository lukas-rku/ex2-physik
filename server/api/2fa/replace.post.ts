import { ensure2faEnabledGlobally, verifyTwofaInput } from "~~/server/utils/twoFaHandler"
import { generateSecret, pendingTwofaSetup } from "~~/server/utils/twofa"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()
  // Unlike onboarding endpoints, this route requires a fully verified login as well as a fresh code.
  const { ok, record } = await verifyTwofaInput(event)
  if (!ok || !record?.twoFactorEnabled || !record.twoFactorSecret) {
    throw createError({ statusCode: 400, statusMessage: "Invalid code or 2FA not enabled" })
  }

  const pending = await pendingTwofaSetup(event)
  await pending.update({ secret: await generateSecret(), previousSecret: record.twoFactorSecret, recoveryCodes: [] })
  return { started: true }
})
