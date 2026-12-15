import { createHash, randomBytes } from "node:crypto"

// Reject the former public example even in existing deployments.
const legacyFingerprint = "4f5a0bcdff675bb6347456759ab763d9a1577fb25322dade4d0273e9c1241bb7"

export function resolveTwofaCookieSecret(value: string | undefined, allowTemporary: boolean): string {
  const secret = value?.trim()
  if (secret && secret.length >= 32 && !/^(.)\1+$/.test(secret)
    && createHash("sha256").update(secret.toLowerCase()).digest("hex") !== legacyFingerprint) {
    return secret
  }
  if (allowTemporary) return randomBytes(32).toString("hex")
  throw new Error("Missing or unsafe TWOFA_COOKIE_SECRET. Generate a new random key as described in README.md.")
}

// Keep one key across requests, including all steps of a pending setup.
let cookieSecret: string | undefined
export function getTwofaCookieSecret(): string {
  return cookieSecret ??= resolveTwofaCookieSecret(
    process.env.TWOFA_COOKIE_SECRET,
    import.meta.dev || import.meta.prerender,
  )
}
