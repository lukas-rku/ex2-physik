import prisma from "../../lib/prisma"
import { generateRecoveryCodes, hashRecoveryCode } from "~~/server/utils/twofa"
import { ensure2faEnabledGlobally, verifyTwofaInput } from "~~/server/utils/twoFaHandler"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()

  const { ok, user, record } = await verifyTwofaInput(event)

  if (!ok || !record?.twoFactorEnabled) {
    throw createError({ statusCode: 400, statusMessage: "Invalid code or 2FA not enabled" })
  }

  const newCodes = generateRecoveryCodes(10)
  const hashed = newCodes.map(hashRecoveryCode)
  // A concurrent replacement must not accept recovery codes generated using the old factor.
  const result = await prisma.user.updateMany({
    where: { id: user.id, twoFactorEnabled: true, twoFactorSecret: record.twoFactorSecret },
    data: { twoFactorRecoveryCodes: hashed },
  })
  if (!result.count) throw createError({ statusCode: 409, statusMessage: "Setup changed" })

  return { recoveryCodes: newCodes }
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
