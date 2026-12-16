import { betterAuth } from "better-auth"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { admin } from "better-auth/plugins"
import { prismaAdapter } from "better-auth/adapters/prisma"
import type { User as PrismaUser } from "@prisma/client"
import { render } from "@vue-email/render"
import prisma from "../lib/prisma"
import { isPrismaUniqueError } from "./prisma"
import { isTwofaGloballyEnabled, verifyTwofaCookie } from "./twofa"
import type { Event } from "./utils"
import verifyAccountEmail from "./emailTemplates/verifyAccountEmail.vue"
import resetPasswordEmail from "./emailTemplates/resetPasswordEmail.vue"
import UpdatedEmailVerificationTemplate from "./emailTemplates/updatedEmailVerificationTemplate.vue"
import { usernameTakenError } from "~~/shared/utils/auth"

const createPrismaAdapter = prismaAdapter(prisma, { provider: "postgresql" })

/**
 * betterAuth config
 */
export const auth = betterAuth({
  database: (options: Parameters<typeof createPrismaAdapter>[0]): ReturnType<typeof createPrismaAdapter> => {
    const adapter = createPrismaAdapter(options)
    return {
      ...adapter,
      async update(input) {
        try {
          return await adapter.update(input)
        } catch (error) {
          // Map only username collisions; email and other errors keep their existing behavior.
          if (input.model === "user" && isPrismaUniqueError(error, "name")) {
            throw new APIError("CONFLICT", usernameTakenError)
          }
          throw error
        }
      },
    }
  },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      const error = ctx.context.returned
      // Better Auth wraps sign-up database failures in an APIError with the original error in details.
      if (ctx.path === "/sign-up/email" && error instanceof APIError
        && isPrismaUniqueError(error.body?.details, "name")) {
        throw new APIError("CONFLICT", usernameTakenError)
      }
    }),
  },
  trustedOrigins: useRuntimeConfig().trustedOrigins.split(","),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    beforeSignIn: async ({ user }: { user: PrismaUser }) => {
      if (user.banned) {
        throw new APIError("FORBIDDEN", {
          message: "Your account has been banned. Please contact an administrator.",
        })
      }
    },
    sendResetPassword: async ({ user, url }, _) => {
      const runtimeConfig = useRuntimeConfig()
      await useNodeMailer().sendMail({
        to: user.email,
        subject: `Setze dein ${runtimeConfig.public.appName} Passwort zurück`,
        text: await render(resetPasswordEmail, {
          url,
          appName: runtimeConfig.public.appName,
          username: user.name,
        }, {
          plainText: true,
        }),
        html: await render(resetPasswordEmail, {
          url,
          appName: runtimeConfig.public.appName,
          username: user.name,
        }, {
          pretty: true,
        }),
      })
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }, _) => {
      const runtimeConfig = useRuntimeConfig()
      await useNodeMailer().sendMail({
        subject: `Verifiziere deinen ${runtimeConfig.public.appName} Account`,
        text: await render(verifyAccountEmail, {
          url,
          appName: runtimeConfig.public.appName,
        }, {
          pretty: true,
        }),
        to: user.email,
        html: await render(verifyAccountEmail, {
          url,
          appName: runtimeConfig.public.appName,
        }, {
          pretty: true,
        }),
      })
    },
  },
  user: {
    additionalFields: {
      isReviewer: {
        type: "boolean",
        required: false,
        defaultValue: false,
        input: false,
      },
    },
    deleteUser: {
      enabled: true,
      beforeDelete: async (user, _) => {
        // There should at least be one admin user in the database
        const adminUsers = await prisma.user.count({ where: { role: "ADMIN" } })
        const userRecord = await prisma.user.findUnique({ where: { id: user.id } })
        const userRole = userRecord?.role
        if (adminUsers === 1 && userRole === "ADMIN") {
          throw new APIError("BAD_REQUEST", { message: "Cannot delete the last admin user" })
        }
      },
      // Cleanup user data after deletion in betterAuth table. Referential fields are set to null as definded in schema.prisma
      afterDelete: async (user, _) => {
        prisma.user.delete({ where: { id: user.id } })
      },
    },
    changeEmail: {
      enabled: true,
      sendChangeEmailVerification: async ({ user, newEmail, url }, _) => {
        const runtimeConfig = useRuntimeConfig()
        await useNodeMailer().sendMail({
          subject: `Verifiziere deine neue Email Adresse für ${runtimeConfig.public.appName}`,
          text: await render(UpdatedEmailVerificationTemplate, {
            url,
            username: user.name,
            newEmail,
          }, {
            pretty: true,
          }),
          to: user.email,
          html: await render(UpdatedEmailVerificationTemplate, {
            url,
            username: user.name,
            newEmail,
          }, {
            pretty: true,
          }),
        })
      },
    },
  },
  plugins: [
    admin({
      defaultRole: "USER",
      adminRole: ["ADMIN"],
    }),
  ],
})

// These requests establish or inspect the second factor before the session is verified.
const twofaEnrollmentRoutes = new Set([
  "GET /api/2fa/status", "GET /api/2fa/setup", "POST /api/2fa/enable",
  "POST /api/2fa/confirm-recovery", "POST /api/2fa/challenge",
])

/** Public reads use guest permissions until this login has completed 2FA. */
export async function getUser(event: Event): Promise<UserDetail | null> {
  const session = await auth.api.getSession({
    headers: event.headers,
    // Only the browser-facing session endpoint should renew the session cookie.
    query: { disableRefresh: true },
  })
  return getSessionUser(event, session)
}

export async function getSessionUser(event: Event, session: typeof auth.$Infer.Session | null): Promise<UserDetail | null> {
  event.context.twofaSessionToken = session?.session.token
  const user = sessionToUserDetail(session) ?? null
  if (user && isTwofaGloballyEnabled() && !twofaEnrollmentRoutes.has(`${event.method} ${getRequestURL(event).pathname}`)) {
    const record = await prisma.user.findUnique({
      where: { id: user.id },
      select: { twoFactorEnabled: true },
    })
    const token = getCookie(event, "twofa_verified")
    if (!record?.twoFactorEnabled || !token || !verifyTwofaCookie(token, user.id, event)) return null
  }
  return user
}

/**
 * getUserDetailOrThrowError()
 */
export async function getUserOrThrowError(event: Event): Promise<UserDetail> {
  const user = await getUser(event)
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: "Not logged in" })
  }
  return user
}
