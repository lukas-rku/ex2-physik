import { describe, vi, beforeEach, it, expect } from "vitest"
import { enableResponse, userWith2faDisabled } from "./data"
import { setupH3Mocks, mockReadBody, setupTwofaMocks, setupAuthMocks, setupTwoFaHandlerMocks, mockGetUserOrThrowError, testUnauthenticated, testMissingCode } from "./setup"
import { users } from "~~/tests/helpers/auth"
import { getEvent } from "~~/tests/helpers/utils"
import { pendingTwofaSetup, verifyTotp } from "~~/server/utils/twofa"

import endpoint from "~~/server/api/2fa/enable.post"

setupH3Mocks()
setupTwofaMocks()
setupTwoFaHandlerMocks()
setupAuthMocks()
vi.stubGlobal("setResponseHeader", vi.fn())

describe("Api Route POST /api/2fa/enable", () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await mockReadBody({ code: "123456" })
    mockGetUserOrThrowError.mockResolvedValue(users.user)
  })

  it("verifies the session secret without saving it to the account", async () => {
    const event = getEvent({ user: users.user, body: { code: "123456" } })
    prisma.user.findUnique = vi.fn().mockResolvedValue(userWith2faDisabled)
    const pending = await pendingTwofaSetup(event)
    vi.mocked(pendingTwofaSetup).mockResolvedValueOnce({
      ...pending, data: { secret: "session-secret", recoveryCodes: [] },
    })
    await expect(endpoint(event)).resolves.toEqual(enableResponse)
    expect(verifyTotp).toHaveBeenCalledWith("123456", "session-secret")
    expect(pending.update).toHaveBeenCalledWith({ secret: "session-secret", ...enableResponse })
    expect(prisma.user.updateMany).not.toHaveBeenCalled()
  })

  it("never falls back to a stale database secret after cancellation", async () => {
    prisma.user.findUnique = vi.fn().mockResolvedValue({ ...userWith2faDisabled, twoFactorSecret: "old" })
    const event = getEvent({ user: users.user, body: { code: "123456" } })
    await expect(endpoint(event)).rejects.toMatchObject({ statusCode: 409 })
    expect(verifyTotp).not.toHaveBeenCalled()
  })

  describe("when code is missing", () => {
    testMissingCode(endpoint)
  })

  describe("when user is not authenticated", () => {
    testUnauthenticated(endpoint, { code: "123456" })
  })
})
