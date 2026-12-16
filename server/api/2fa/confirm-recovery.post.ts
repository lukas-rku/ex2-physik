import prisma from "../../lib/prisma"
import { getUserOrThrowError } from "~~/server/utils/auth"
import { confirmTwofaSession, hashRecoveryCode, pendingTwofaSetup, requireTwofaVerification } from "~~/server/utils/twofa"
import { ensure2faEnabledGlobally, limitTwofaAttempts } from "~~/server/utils/twoFaHandler"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()
  const user = await getUserOrThrowError(event)
  const body = await readBody(event)
  if (body?.saved !== true) throw createError({ statusCode: 400, statusMessage: "Confirmation required" })
  const pending = await pendingTwofaSetup(event)
  const { secret, recoveryCodes, previousSecret } = pending.data
  if (!secret || !recoveryCodes?.length) throw createError({ statusCode: 409, statusMessage: "Setup expired" })
  const token = previousSecret ? requireTwofaVerification(event, user.id) : null
  await limitTwofaAttempts(event, user.id)
  const hashed = await Promise.all(recoveryCodes.map(hashRecoveryCode))
  if (previousSecret && token) {
    // Replace both factors atomically; log out other sessions verified against the old setup.
    await prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: { id: user.id, twoFactorEnabled: true, twoFactorSecret: previousSecret },
        data: { twoFactorSecret: secret, twoFactorRecoveryCodes: hashed },
      })
      if (!result.count) throw createError({ statusCode: 409, statusMessage: "Setup changed" })
      await tx.session.deleteMany({ where: { userId: user.id, token: { not: token } } })
    })
  } else {
    const result = await prisma.user.updateMany({
      where: { id: user.id, twoFactorEnabled: false, twoFactorSecret: null },
      data: { twoFactorEnabled: true, twoFactorSecret: secret, twoFactorRecoveryCodes: hashed },
    })
    if (!result.count) throw createError({ statusCode: 409, statusMessage: "Setup changed" })
  }
  confirmTwofaSession(event, user.id)
  await pending.clear()
  return { confirmed: true }
})
