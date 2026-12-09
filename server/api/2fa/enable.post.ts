import prisma from "../../lib/prisma"
import { getUserOrThrowError } from "~~/server/utils/auth"
import { pendingTwofaSetup, generateRecoveryCodes, requireTwofaVerification, verifyTotp } from "~~/server/utils/twofa"
import { ensure2faEnabledGlobally } from "~~/server/utils/twoFaHandler"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()

  const user = await getUserOrThrowError(event)
  const body = await readBody<{ code: string }>(event)
  if (typeof body?.code !== "string" || !body.code) throw createError({ statusCode: 400, statusMessage: "Code required" })

  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { twoFactorSecret: true, twoFactorEnabled: true },
  })

  const pending = await pendingTwofaSetup(event)
  const previousSecret = pending.data.previousSecret
  const secret = previousSecret ? pending.data.secret : record?.twoFactorSecret
  if (previousSecret) {
    requireTwofaVerification(event, user.id)
    if (!record?.twoFactorEnabled || record.twoFactorSecret !== previousSecret) {
      throw createError({ statusCode: 409, statusMessage: "Setup changed" })
    }
  } else if (record?.twoFactorEnabled) {
    throw createError({ statusCode: 400, statusMessage: "2FA already enabled" })
  }
  if (!secret) throw createError({ statusCode: 400, statusMessage: "2FA not initialized" })

  if (!(await verifyTotp(body.code, secret))) {
    throw createError({ statusCode: 400, statusMessage: "Invalid code" })
  }

  const recovery = generateRecoveryCodes(10)
  await pending.update({ secret, recoveryCodes: recovery })
  return { recoveryCodes: recovery }
})

defineRouteMeta({
  openAPI: {
    tags: ["Two-Factor Authentication"],
    summary: "Enable 2FA",
    description: "Confirms 2FA setup by validating a TOTP code and generating recovery codes.",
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
                description: "6-digit TOTP code",
              },
            },
          },
        },
      },
    },
    responses: {
      200: {
        description: "2FA enabled",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                recoveryCodes: {
                  type: "array",
                  items: { type: "string" },
                  example: ["abcd-efgh", "ijkl-mnop"],
                },
              },
            },
          },
        },
      },
      400: { description: "Invalid code or already enabled" },
    },
  },
})
