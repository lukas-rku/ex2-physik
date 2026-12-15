import crypto from "node:crypto"
import type { H3Event } from "h3"
import { generateTOTP, verifyTOTP, getTOTPAuthUri } from "@epic-web/totp"
import jwt from "jsonwebtoken"
import bcrypt from "bcrypt"
import { getTwofaCookieSecret } from "../security/twofa-cookie-secret"

const DEFAULT_STEP = Number(process.env.TWOFA_STEP ?? 30)
const DEFAULT_DIGITS = Number(process.env.TWOFA_DIGITS ?? 6)
const PENDING_SECONDS = 15 * 60
const VERIFIED_SECONDS = 12 * 60 * 60
const ISSUER = process.env.TWOFA_ISSUER ?? (process.env.NUXT_PUBLIC_APP_NAME ?? "App")

export async function generateSecret(): Promise<string> {
  const { secret } = await generateTOTP({ period: DEFAULT_STEP, digits: DEFAULT_DIGITS })
  return secret
}

export async function verifyTotp(
  code: string,
  secret: string,
  opts?: { step?: number, digits?: number, window?: number },
): Promise<boolean> {
  const period = opts?.step ?? DEFAULT_STEP
  const digits = opts?.digits ?? DEFAULT_DIGITS
  if (code.length !== digits || !/^\d+$/.test(code)) return false
  const window = opts?.window ?? 1
  const result = await verifyTOTP({ otp: code, secret, period, digits, window })
  return result !== null
}

export function buildOtpauthUrl({
  secret,
  accountName,
  issuer = ISSUER,
  digits = DEFAULT_DIGITS,
  period = DEFAULT_STEP,
}: {
  secret: string
  accountName: string
  issuer?: string
  digits?: number
  period?: number
}): string {
  return getTOTPAuthUri({
    secret,
    accountName,
    issuer,
    digits,
    period,
    algorithm: "SHA-1",
  })
}

export function generateRecoveryCodes(count = 10): string[] {
  const codes: string[] = []
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(5).toString("hex").slice(0, 10).toUpperCase()
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`)
  }
  return codes
}

export function hashRecoveryCode(code: string): Promise<string> {
  return bcrypt.hash(code.toUpperCase(), 10)
}

export async function verifyRecoveryCode(code: string, stored: string): Promise<boolean> {
  try {
    return await bcrypt.compare(code.toUpperCase(), stored)
  } catch {
    return false
  }
}

export function isTwofaGloballyEnabled(): boolean {
  // Nitro sets import.meta.dev at build time; runtime environment variables cannot bypass production 2FA.
  return import.meta.dev !== true || process.env.DEV_REQUIRE_2FA === "true"
}

function sessionSigningKey(event: H3Event) {
  const token = event.context.twofaSessionToken
  if (!token) throw createError({ statusCode: 401, statusMessage: "Session required" })
  return crypto.createHmac("sha256", getTwofaCookieSecret()).update(token).digest()
}

export function pendingTwofaSetup(event: H3Event) {
  // A replacement is bound to this session and the active secret it was authorized against.
  return useSession<{ secret: string, recoveryCodes: string[], previousSecret?: string }>(event, {
    name: "twofa_setup",
    maxAge: PENDING_SECONDS,
    password: sessionSigningKey(event).toString("hex"),
    sessionHeader: false,
    cookie: { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/api/2fa" },
  })
}

export const regeneratedRecoveriesCookie = "twofa_recoveries"
export const regeneratedRecoveriesPath = "/api/2fa/recoveries"

export function pendingRegeneratedRecoveries(event: H3Event) {
  // Keep the unconfirmed copy sealed and bound to the login that generated it.
  return useSession<{ batchId: string, recoveryCodes: string[], hashes: string[] }>(event, {
    name: regeneratedRecoveriesCookie,
    maxAge: PENDING_SECONDS,
    password: sessionSigningKey(event).toString("hex"),
    sessionHeader: false,
    cookie: { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: regeneratedRecoveriesPath },
  })
}

export function requireTwofaVerification(event: H3Event, userId: string): string {
  const sessionToken = event.context.twofaSessionToken
  const proof = getCookie(event, "twofa_verified")
  if (!sessionToken || !proof || !verifyTwofaCookie(proof, userId, event)) {
    throw createError({ statusCode: 401, statusMessage: "2FA verification required" })
  }
  return sessionToken
}

export function confirmTwofaSession(event: H3Event, userId: string) {
  const token = jwt.sign({ userId, typ: "2fa" }, sessionSigningKey(event), { algorithm: "HS256", expiresIn: VERIFIED_SECONDS })
  setCookie(event, "twofa_verified", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  })
}

export function verifyTwofaCookie(token: string, userId: string, event: H3Event): boolean {
  try {
    // maxAge also bounds proofs issued before we added the exp claim.
    const decoded = jwt.verify(token, sessionSigningKey(event), { algorithms: ["HS256"], maxAge: VERIFIED_SECONDS }) as { userId?: string, typ?: string }
    return decoded.userId === userId && decoded.typ === "2fa"
  } catch {
    return false
  }
}
