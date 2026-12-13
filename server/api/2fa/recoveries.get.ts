import { getUserOrThrowError } from "~~/server/utils/auth"
import { pendingRegeneratedRecoveries, regeneratedRecoveriesCookie } from "~~/server/utils/twofa"
import { ensure2faEnabledGlobally, getTwofaUserRecord } from "~~/server/utils/twoFaHandler"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()
  const user = await getUserOrThrowError(event)
  setResponseHeader(event, "Cache-Control", "no-store")
  if (!getCookie(event, regeneratedRecoveriesCookie)) return { pending: null }

  const { data: { batchId, recoveryCodes, hashes } } = await pendingRegeneratedRecoveries(event)
  if (!batchId || !recoveryCodes?.length || !hashes?.length) return { pending: null }

  const record = await getTwofaUserRecord(user.id)
  if (!record?.twoFactorEnabled) return { pending: null }

  // Do not display codes consumed or replaced since generation.
  const activeHashes = new Set(record.twoFactorRecoveryCodes)
  const remaining = recoveryCodes.filter((_, index) => activeHashes.has(hashes[index]))
  return { pending: remaining.length ? { batchId, recoveryCodes: remaining } : null }
})
