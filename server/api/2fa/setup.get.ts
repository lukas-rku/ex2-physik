import QRCode from "qrcode"
import prisma from "../../lib/prisma"
import { getUserOrThrowError } from "~~/server/utils/auth"
import { buildOtpauthUrl, generateSecret, pendingTwofaSetup, requireTwofaVerification } from "~~/server/utils/twofa"
import { ensure2faEnabledGlobally } from "~~/server/utils/twoFaHandler"

export default defineEventHandler(async (event) => {
  ensure2faEnabledGlobally()
  const runtime = useRuntimeConfig()
  const user = await getUserOrThrowError(event)
  setResponseHeader(event, "Cache-Control", "no-store")
  const pending = await pendingTwofaSetup(event)
  const { previousSecret, recoveryCodes } = pending.data
  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { twoFactorSecret: true, twoFactorEnabled: true },
  })
  if (!record) throw createError({ statusCode: 404, statusMessage: "User not found" })
  if (previousSecret) {
    requireTwofaVerification(event, user.id)
    if (!record.twoFactorEnabled || record.twoFactorSecret !== previousSecret || !pending.data.secret) {
      throw createError({ statusCode: 409, statusMessage: "Setup changed" })
    }
  } else if (record.twoFactorEnabled) {
    throw createError({ statusCode: 409, statusMessage: "2FA already enabled" })
  } else if (record.twoFactorSecret) {
    // Older versions persisted unfinished enrollments. Never clear an active factor.
    await prisma.user.updateMany({
      where: { id: user.id, twoFactorEnabled: false, twoFactorSecret: record.twoFactorSecret },
      data: { twoFactorSecret: null },
    })
  }
  if (pending.data.secret && recoveryCodes?.length) return { recoveryCodes }
  // Keep the QR code stable on reload and discard it with the session on sign-out.
  const secret = pending.data.secret || await generateSecret()
  if (!pending.data.secret) await pending.update({ secret, recoveryCodes: [] })
  const otpauthUrl = buildOtpauthUrl({ secret, accountName: user.email, issuer: runtime.public.appName })
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl)

  return {
    secret,
    otpauthUrl,
    issuer: runtime.public.appName,
    qrDataUrl,
  }
})

defineRouteMeta({
  openAPI: {
    tags: ["Two-Factor Authentication"],
    summary: "Initialize 2FA",
    description: "Generates a TOTP secret and otpauth URL for authenticator apps.",
    responses: {
      200: {
        description: "2FA setup initialized",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                secret: { type: "string", example: "JBSWY3DPEHPK3PXP" },
                otpauthUrl: { type: "string" },
                issuer: { type: "string", example: process.env.APP_IMAGE || "PhyExDB" },
                qrDataUrl: { type: "string" },
              },
            },
          },
        },
      },
      404: { description: "2FA globally disabled" },
    },
  },
})
