import { randomBytes } from "node:crypto"
import { describe, expect, it, vi } from "vitest"
import { getTwofaCookieSecret, resolveTwofaCookieSecret } from "~~/server/security/twofa-cookie-secret"

describe("2FA cookie signing key", () => {
  it.each([undefined, "", " ".repeat(64), "a".repeat(64), "ab".repeat(15)])(
    "rejects an unsafe production key (%#)",
    (value) => {
      expect(() => resolveTwofaCookieSecret(value, false)).toThrow("TWOFA_COOKIE_SECRET")
    },
  )

  it("preserves the configured key across environments", () => {
    const key = randomBytes(32).toString("base64")
    expect(resolveTwofaCookieSecret(key, false)).toBe(key)
    expect(resolveTwofaCookieSecret(key, true)).toBe(key)
  })

  it("generates independent temporary keys when local configuration is missing or invalid", () => {
    const first = resolveTwofaCookieSecret(undefined, true)
    const second = resolveTwofaCookieSecret("short", true)
    expect(first).toMatch(/^[a-f0-9]{64}$/)
    expect(second).toMatch(/^[a-f0-9]{64}$/)
    expect(first).not.toBe(second)
  })

  it("uses the same key throughout the test server's lifetime", () => {
    const key = getTwofaCookieSecret()
    expect(key).toBe(process.env.TWOFA_COOKIE_SECRET)
    try {
      vi.stubEnv("TWOFA_COOKIE_SECRET", randomBytes(32).toString("hex"))
      expect(getTwofaCookieSecret()).toBe(key)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
