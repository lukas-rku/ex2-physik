import type { H3Event } from "h3"
import prisma from "../lib/prisma"
import { getUserOrThrowError } from "~~/server/utils/auth"
import { verifyRecoveryCode, verifyTotp, isTwofaGloballyEnabled } from "~~/server/utils/twofa"

export async function getTwofaUserRecord(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      twoFactorEnabled: true,
      twoFactorSecret: true,
      twoFactorRecoveryCodes: true,
    },
  })
}

// Reserve a slot atomically before doing expensive work. A rejected request
// neither extends the window nor increments the counter.
export async function limitTwofaAttempts(event: H3Event, userId: string) {
  const updated = await prisma.$executeRaw`
    INSERT INTO "TwofaWindow" ("userId", "resetAt", "attempts")
    VALUES (${userId}, NOW() + INTERVAL '1 minute', 1)
    ON CONFLICT ("userId") DO UPDATE SET
      "attempts" = CASE WHEN "TwofaWindow"."resetAt" <= NOW() THEN 1 ELSE "TwofaWindow"."attempts" + 1 END,
      "resetAt" = CASE WHEN "TwofaWindow"."resetAt" <= NOW() THEN EXCLUDED."resetAt" ELSE "TwofaWindow"."resetAt" END
    WHERE "TwofaWindow"."resetAt" <= NOW() OR "TwofaWindow"."attempts" < 10
  `
  if (updated === 0) {
    setResponseHeader(event, "Retry-After", "60")
    throw createError({ statusCode: 429, statusMessage: "Too many 2FA attempts" })
  }
}

export async function verifyTwofaInput(event: H3Event) {
  const body = await readBody<{ code?: string }>(event)
  if (typeof body?.code !== "string" || !body.code.trim()) {
    throw createError({ statusCode: 400, statusMessage: "Code required" })
  }

  const user = await getUserOrThrowError(event)
  await limitTwofaAttempts(event, user.id)
  const record = await getTwofaUserRecord(user.id)

  if (!record) {
    throw createError({ statusCode: 404, statusMessage: "User not found" })
  }

  let ok = false
  const input = body.code.trim()

  if (/^\d+$/.test(input) && record.twoFactorSecret) {
    ok = await verifyTotp(input, record.twoFactorSecret)
  }

  // Never run bcrypt for a mistyped TOTP or malformed input.
  if (/^[A-F0-9]{5}-[A-F0-9]{5}$/i.test(input)) {
    for (const [idx, stored] of record.twoFactorRecoveryCodes.entries()) {
      if (!await verifyRecoveryCode(input, stored)) continue
      // Remove used recovery code
      const updatedCodes = [...record.twoFactorRecoveryCodes]
      updatedCodes.splice(idx, 1)
      const consumed = await prisma.user.updateMany({
        where: {
          id: user.id,
          twoFactorEnabled: record.twoFactorEnabled,
          twoFactorSecret: record.twoFactorSecret,
          twoFactorRecoveryCodes: { equals: record.twoFactorRecoveryCodes },
        },
        data: { twoFactorRecoveryCodes: updatedCodes },
      })
      ok = consumed.count === 1
      break
    }
  }

  return { ok, user, record }
}

export function ensure2faEnabledGlobally() {
  const enabledGlobally = isTwofaGloballyEnabled()
  if (!enabledGlobally) {
    throw createError({ statusCode: 404, statusMessage: "Not found" })
  }
}
