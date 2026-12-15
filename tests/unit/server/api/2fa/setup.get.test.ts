import { describe, vi, beforeEach, it, expect } from "vitest"
import { userWith2faDisabled } from "./data"
import { setupH3Mocks, setupAuthMocks, setupTwofaMocks, mockGetUserOrThrowError, testUnauthenticated } from "./setup"
import { users } from "~~/tests/helpers/auth"
import * as u from "~~/tests/helpers/utils"

import endpoint from "~~/server/api/2fa/setup.get"
import { pendingTwofaSetup } from "~~/server/utils/twofa"

setupH3Mocks()
setupAuthMocks()
setupTwofaMocks()
vi.stubGlobal("setResponseHeader", vi.fn())

// Mock QRCode
vi.mock("qrcode", () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,mockqrcode"),
  },
}))

// Mock useRuntimeConfig
vi.stubGlobal("useRuntimeConfig", vi.fn().mockReturnValue({
  public: { appName: "EX2Physik" },
}))

describe("Api Route GET /api/2fa/setup", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prisma.user.findUnique = vi.fn().mockResolvedValue(userWith2faDisabled)
    prisma.user.updateMany = vi.fn().mockResolvedValue({ count: 1 })
    mockGetUserOrThrowError.mockResolvedValue(users.user)
  })

  describe("when user is authenticated", () => {
    it("returns the same pending codes on reload without replacing the authenticator", async () => {
      const pending = await pendingTwofaSetup(u.getEvent({ user: users.user }))
      const recoveryCodes = ["ABCDE-12345"]
      vi.mocked(pendingTwofaSetup).mockResolvedValueOnce({
        ...pending, data: { secret: "pending-secret", recoveryCodes },
      })
      expect(await endpoint(u.getEvent({ user: users.user }))).toEqual({ recoveryCodes })
      expect(prisma.user.updateMany).not.toHaveBeenCalled()
    })

    it("reuses the pending QR secret on reload", async () => {
      const event = u.getEvent({ user: users.user })
      const pending = await pendingTwofaSetup(event)
      vi.mocked(pendingTwofaSetup).mockResolvedValueOnce({
        ...pending, data: { secret: "pending-secret", recoveryCodes: [] },
      })
      expect(await endpoint(event)).toMatchObject({ secret: "pending-secret" })
      expect(pending.update).not.toHaveBeenCalled()
      expect(prisma.user.updateMany).not.toHaveBeenCalled()
    })

    it("cleans up an unfinished enrollment from older versions only while disabled", async () => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ ...userWith2faDisabled, twoFactorSecret: "old" })
      await endpoint(u.getEvent({ user: users.user }))
      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: users.user.id, twoFactorEnabled: false, twoFactorSecret: "old" },
        data: { twoFactorSecret: null },
      })
    })

    it("stores a new secret only in the pending session", async () => {
      const context = u.getTestContext({
        data: userWith2faDisabled,
        expected: undefined,
        endpoint,
        user: users.user,
      })

      const response = await context.endpoint(u.getEvent(context))

      expect(response).toMatchObject({
        secret: "JBSWY3DPEHPK3PXP",
        issuer: "EX2Physik",
        qrDataUrl: "data:image/png;base64,mockqrcode",
      })
      expect(response.otpauthUrl).toContain("otpauth://totp/")
      const pending = await pendingTwofaSetup(u.getEvent(context))
      expect(pending.update).toHaveBeenCalledWith({ secret: response.secret, recoveryCodes: [] })
      expect(prisma.user.updateMany).not.toHaveBeenCalled()
    })
  })

  describe("when user is not authenticated", () => {
    testUnauthenticated(endpoint)
  })
})
