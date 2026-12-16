import { randomUUID } from "node:crypto"
import prisma from "../../lib/prisma"
import { generateRecoveryCodes, hashRecoveryCode, pendingRegeneratedRecoveries } from "~~/server/utils/twofa"
import { ensure2faEnabledGlobally, verifyTwofaInput } from "~~/server/utils/twoFaHandler"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()

  const { ok, user, record } = await verifyTwofaInput(event)

  if (!ok || !record?.twoFactorEnabled) {
    throw createError({ statusCode: 400, statusMessage: "Invalid code or 2FA not enabled" })
  }

  setResponseHeader(event, "Cache-Control", "no-store")
  const pending = await pendingRegeneratedRecoveries(event)
  const batchId = randomUUID()
  const recoveryCodes = generateRecoveryCodes(10)
  const hashes = await Promise.all(recoveryCodes.map(hashRecoveryCode))
  // A concurrent replacement must not accept recovery codes generated using the old factor.
  const result = await prisma.user.updateMany({
    where: { id: user.id, twoFactorEnabled: true, twoFactorSecret: record.twoFactorSecret },
    data: { twoFactorRecoveryCodes: hashes },
  })
  if (!result.count) throw createError({ statusCode: 409, statusMessage: "Setup changed" })

  // Only hashes are stored in the database; the sealed copy supports reloads.
  await pending.update({ batchId, recoveryCodes, hashes })
  return { batchId, recoveryCodes }
})

defineRouteMeta({
  openAPI: {
    tags: ["Two-Factor Authentication"],
    summary: "Regenerate recovery codes",
    description: "Generates a new set of recovery codes after verifying a 2FA code.",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["code"],
            properties: {
              code: {
                type: "string",
                description: "TOTP or recovery code",
              },
            },
          },
        },
      },
    },
    responses: {
      200: {
        description: "New recovery codes generated",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                batchId: { type: "string" },
                recoveryCodes: {
                  type: "array",
                  items: { type: "string" },
                },
              },
            },
          },
        },
      },
      400: { description: "Invalid code or 2FA not enabled" },
    },
  },
})
