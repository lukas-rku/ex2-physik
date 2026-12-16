import { afterAll, afterEach, describe, expect, it, vi } from "vitest"
import bcrypt from "bcrypt"
import { users } from "~~/tests/helpers/auth"
import { getEvent } from "~~/tests/helpers/utils"
import { verifyTwofaInput } from "~~/server/utils/twoFaHandler"
import { confirmTwofaSession, pendingRegeneratedRecoveries, pendingTwofaSetup, verifyTwofaCookie } from "~~/server/utils/twofa"
import logging from "~~/server/middleware/0_logging"

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
afterAll(() => {
  vi.unstubAllGlobals()
})

describe("2FA lifetime and data protection", () => {
  it("binds the proof to the user and session and expires it after 12 hours", () => {
    vi.useFakeTimers()
    const event = getEvent({ user: users.user })
    event.context.twofaSessionToken = "first-session"
    const setCookie = vi.fn()
    vi.stubGlobal("setCookie", setCookie)
    confirmTwofaSession(event, users.user.id)
    const proof = setCookie.mock.calls[0]![2]
    expect(verifyTwofaCookie(proof, users.user.id, event)).toBe(true)
    expect(verifyTwofaCookie(proof, "other-user", event)).toBe(false)
    event.context.twofaSessionToken = "other-session"
    expect(verifyTwofaCookie(proof, users.user.id, event)).toBe(false)
    event.context.twofaSessionToken = "first-session"
    vi.advanceTimersByTime(12 * 60 * 60 * 1000)
    expect(verifyTwofaCookie(proof, users.user.id, event)).toBe(false)
  })

  it("bounds both sealed display sessions to 15 minutes", async () => {
    const event = getEvent({ user: users.user })
    event.context.twofaSessionToken = "test-session"
    const useSession = vi.fn()
    vi.stubGlobal("useSession", useSession)
    await pendingTwofaSetup(event)
    await pendingRegeneratedRecoveries(event)
    expect(useSession).toHaveBeenCalledTimes(2)
    for (const [, config] of useSession.mock.calls) {
      expect(config.maxAge).toBe(900)
      expect(config.cookie.httpOnly).toBe(true)
    }
  })

  it.each(["123456", "bad-code"])("skips bcrypt for non-recovery input %s", async (code) => {
    const compare = vi.spyOn(bcrypt, "compare")
    vi.mocked(prisma.$executeRaw).mockResolvedValueOnce(1)
    prisma.user.findUnique = vi.fn().mockResolvedValue({
      twoFactorEnabled: true, twoFactorSecret: "JBSWY3DPEHPK3PXP", twoFactorRecoveryCodes: ["hash"],
    })
    await verifyTwofaInput(getEvent({ user: users.user, body: { code } }))
    expect(compare).not.toHaveBeenCalled()
  })

  it("omits auth tokens and query values from request logs", async () => {
    const debug = vi.fn()
    vi.stubGlobal("logger", { debug })
    vi.stubGlobal("getRequestURL", () => new URL("https://example.test/api/auth/reset-password/private?token=hidden"))
    await logging(getEvent({ additionalEventProperties: { method: "GET" } }))
    expect(debug).toHaveBeenCalledWith("GET /api/auth/*", { label: "route" })
  })
})
