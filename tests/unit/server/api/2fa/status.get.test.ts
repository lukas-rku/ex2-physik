import { beforeEach, describe, expect, it, vi } from "vitest"
import { statusDisabled, statusEnabled, userWith2faEnabled, userWith2faDisabled } from "./data"
import { setupH3Mocks, mockParseCookies, setupAuthMocks, setupTwofaMocks, mockGetUser } from "./setup"
import { users } from "~~/tests/helpers/auth"
import * as u from "~~/tests/helpers/utils"
import { isTwofaGloballyEnabled } from "~~/server/utils/twofa"

import endpoint from "~~/server/api/2fa/status.get"

setupH3Mocks()
setupAuthMocks()
setupTwofaMocks()

describe("Api Route GET /api/2fa/status", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("does not ask for setup or verification when 2FA is bypassed", async () => {
    vi.mocked(isTwofaGloballyEnabled).mockReturnValueOnce(false)
    expect(await endpoint(u.getEvent({ user: users.user }))).toEqual({
      enabled: false,
      required: false,
      setupRequired: false,
      bypassed: true,
    })
    expect(mockGetUser).not.toHaveBeenCalled()
  })

  describe("when 2FA is disabled for user", () => {
    const expected = { ...statusDisabled, setupRequired: true }

    const context = u.getTestContext({
      data: userWith2faDisabled,
      expected,
      endpoint,
      user: users.user,
    })

    beforeEach(() => {
      prisma.user.findUnique = vi.fn().mockResolvedValue({ twoFactorEnabled: false })
    })

    // tests
    {
      u.testSuccess(context)
    }
  })

  describe("when 2FA is enabled for user and not verified", () => {
    const expected = statusEnabled

    const context = u.getTestContext({
      data: userWith2faEnabled,
      expected,
      endpoint,
      user: users.user,
    })

    beforeEach(async () => {
      await mockParseCookies({})
      prisma.user.findUnique = vi.fn().mockResolvedValue({ twoFactorEnabled: true })
    })

    // tests
    {
      u.testSuccess(context)
    }
  })

  describe("when user is not logged in", () => {
    const expected = statusDisabled

    const context = u.getTestContext({
      data: undefined,
      expected,
      endpoint,
      user: users.guest,
    })

    beforeEach(async () => {
      mockGetUser.mockResolvedValue(null)
    })

    // tests
    {
      u.testSuccess(context)
    }
  })
})
