import { parseCookies } from "h3"
import prisma from "../../lib/prisma"
import { getUser } from "~~/server/utils/auth"
import { verifyTwofaCookie, isTwofaGloballyEnabled } from "~~/server/utils/twofa"
import type { TwofaStatus } from "~~/shared/types/TwofaStatus.type"

export default defineEventHandler(async (event): Promise<TwofaStatus> => {
  const enabledGlobally = isTwofaGloballyEnabled()
  if (!enabledGlobally) {
    return { enabled: false, required: false, setupRequired: false, bypassed: true }
  }
  const user = await getUser(event)
  if (!user) {
    return { enabled: false, required: false, setupRequired: false }
  }
  const record = await prisma.user.findUnique({ where: { id: user.id }, select: { twoFactorEnabled: true } })
  const enabled = !!record?.twoFactorEnabled
  if (!enabled) return { enabled: false, required: false, setupRequired: true }

  const cookies = parseCookies(event)
  const token = cookies["twofa_verified"]
  const verified = token ? verifyTwofaCookie(token, user.id, event) : false

  return { enabled: true, required: !verified, setupRequired: false }
})

defineRouteMeta({
  openAPI: {
    tags: ["Two-Factor Authentication"],
    summary: "Get 2FA status",
    description: "Returns whether 2FA is enabled and if verification is required.",
    responses: {
      200: {
        description: "2FA status",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                enabled: { type: "boolean", example: true },
                required: { type: "boolean", example: false },
                bypassed: { type: "boolean", description: "Only present when 2FA is skipped in development." },
              },
            },
          },
        },
      },
    },
  },
})
