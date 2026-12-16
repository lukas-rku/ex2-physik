import { randomUUID } from "node:crypto"
import { expect, test, type Page } from "@playwright/test"
import { generateTOTP } from "@epic-web/totp"
import { PrismaClient } from "@prisma/client"

const db = new PrismaClient()
const password = "TestAccount1"
const otp = async (secret: string) => (await generateTOTP({ secret })).otp

test.beforeAll(async () => {
  await expect.poll(async () => db.user.count().catch(() => 0), { timeout: 60000 }).toBeGreaterThan(0)
})
test.afterAll(async () => {
  await db.$disconnect()
})

async function register(page: Page) {
  const name = "test-" + randomUUID()
  const email = name + "@test.test"
  await page.goto("/register")
  const submit = page.getByRole("button", { name: "Registrieren" })
  await expect(submit).toBeEnabled()
  await page.locator("#email").fill(email)
  await page.locator("#name").fill(name)
  await page.locator("#password").fill(password)
  await page.locator("#confirmPassword").fill(password)
  await page.getByLabel("Ich akzeptiere die").click()
  await submit.click()
  await expect(page.locator("#setup-code")).toBeVisible()
  const setupCookie = (await page.context().cookies()).find(cookie => cookie.name === "twofa_setup")
  expect(setupCookie?.expires).toBeGreaterThan(Date.now() / 1000)
  expect(setupCookie?.expires).toBeLessThanOrEqual(Date.now() / 1000 + 900)
  return email
}

async function login(page: Page, email: string, pass = password) {
  const result = await page.request.post("/api/auth/sign-in/email", { data: { email, password: pass } })
  expect(result.status()).toBe(200)
}

async function enroll(page: Page) {
  const secret = await page.locator("#setup-secret").inputValue()
  await page.locator("#setup-code").fill(await otp(secret))
  await page.getByRole("button", { name: "Code bestätigen" }).click()
  const reveal = page.getByRole("button", { name: "Wiederherstellungscodes anzeigen" })
  await expect(reveal).toBeVisible()
  await expect(page.locator("ul.font-mono li").first()).toHaveText("•••••-•••••")
  await page.reload()
  await reveal.click()
  const recovery = await page.locator("ul.font-mono li").first().innerText()
  const next = page.getByRole("button", { name: "Weiter", exact: true })
  await expect(next).toBeDisabled()
  await page.getByRole("checkbox").check()
  await next.click()
  await expect(page).toHaveURL("/profile")
  return { secret, recovery }
}

test("registration, interrupted login, one-time recovery and normal app login", async ({ page }) => {
  const email = await register(page)
  const { secret, recovery } = await enroll(page)
  const destination = "/profile?from=link"
  for (const useRecovery of [true, false]) {
    await page.request.post("/api/auth/sign-out", { data: {} })
    await login(page, email)
    await page.goto(destination)
    await expect(page).toHaveURL(url => url.pathname === "/2fa/challenge" && url.searchParams.get("redirect") === destination)
    expect(await (await page.request.get("/api/auth/get-session")).json()).toBeNull()
    expect((await page.request.get("/api/experiments/attributes")).status()).toBe(200)
    const invalid = await page.request.post("/api/2fa/challenge", { data: { code: useRecovery ? "bad" : recovery } })
    expect(invalid.status()).toBe(400)
    await page.locator("#challenge-code").fill(useRecovery ? recovery : await otp(secret))
    await page.getByRole("button", { name: "Bestätigen", exact: true }).click()
    await expect(page).toHaveURL(destination)
  }
})

test("replace the authenticator and hide regenerated recovery codes across reloads", async ({ page }) => {
  await register(page)
  const current = await enroll(page)
  expect((await page.request.post("/api/2fa/replace", { data: { code: await otp(current.secret) } })).status()).toBe(200)
  await page.goto("/2fa/setup?replace=1")
  const replacement = await enroll(page)
  expect(replacement.secret !== current.secret).toBe(true)
  expect((await page.request.post("/api/2fa/recoveries", { data: { code: await otp(replacement.secret) } })).status()).toBe(200)
  await page.reload()
  const reveal = page.getByRole("button", { name: "Wiederherstellungscodes anzeigen" })
  await reveal.click()
  await page.getByText("Ich habe meine Wiederherstellungscodes gespeichert.").click()
  await page.getByRole("button", { name: "Bestätigen und ausblenden" }).click()
  await expect(page.getByText("Neue Wiederherstellungscodes", { exact: true })).toBeHidden()
  await page.reload()
  await expect(page.locator("#twofa-regeneration-code")).toBeEnabled()
  await expect(reveal).toBeHidden()
})

test("cancel setup, cancel device change and reset through a verified admin", async ({ page, browser, baseURL }) => {
  const email = await register(page)
  await page.getByText("Vorgang abbrechen").click()
  await expect(page).toHaveURL("/register")
  const user = await db.user.findUniqueOrThrow({ where: { email } })
  expect(user.twoFactorSecret).toBeNull()
  await login(page, email)
  await page.goto("/profile")
  const { secret } = await enroll(page)
  expect((await page.request.post("/api/2fa/replace", { data: { code: await otp(secret) } })).status()).toBe(200)
  await page.goto("/2fa/setup?replace=1")
  await expect(page.locator("#setup-code")).toBeVisible()
  await page.getByText("Vorgang abbrechen").click()
  await expect(page).toHaveURL("/profile")
  expect((await db.user.findUniqueOrThrow({ where: { email } })).twoFactorSecret === secret).toBe(true)

  const admin = await browser.newPage({ baseURL })
  try {
    await login(admin, "admin@test.test", "password")
    await admin.goto("/profile")
    await enroll(admin)
    expect((await admin.request.post(`/api/users/${user.id}/reset-2fa`)).status()).toBe(200)
  } finally {
    await admin.close()
  }
  expect(await (await page.request.get("/api/auth/get-session")).json()).toBeNull()
  await login(page, email)
  await page.goto("/profile")
  await expect(page.locator("#setup-code")).toBeVisible()
  await page.getByText("Vorgang abbrechen").click()
  await expect(page).toHaveURL(url => url.pathname === "/login")
})

test("expired replacement setup leaves the active authenticator intact", async ({ page }) => {
  const email = await register(page)
  const { secret } = await enroll(page)
  expect((await page.request.post("/api/2fa/replace", { data: { code: await otp(secret) } })).status()).toBe(200)
  await page.goto("/2fa/setup?replace=1")
  await expect(page.locator("#setup-code")).toBeVisible()
  const replacement = await page.locator("#setup-secret").inputValue()
  // Simulate the browser expiring only the pending setup, not the verified login.
  await page.context().clearCookies({ name: "twofa_setup" })
  await page.locator("#setup-code").fill(await otp(replacement))
  await page.getByRole("button", { name: "Code bestätigen" }).click()
  await expect(page.getByRole("alert").filter({ hasText: "Einrichtung ist abgelaufen" })).toBeVisible()
  await expect(page.locator("#setup-secret")).toHaveCount(0)
  const user = await db.user.findUniqueOrThrow({ where: { email } })
  expect(user.twoFactorEnabled && user.twoFactorSecret === secret).toBe(true)
})

test("parallel attempts share the last slot and verification resumes after expiry", async ({ page }) => {
  const email = await register(page)
  const { secret } = await enroll(page)
  const { id: userId } = await db.user.findUniqueOrThrow({ where: { email } })
  await db.twofaWindow.update({ where: { userId }, data: { attempts: 9, resetAt: new Date(Date.now() + 60000) } })
  const attempt = (action: string) => page.request.post("/api/2fa/" + action, { data: { code: "invalid" } })
  const results = await Promise.all([attempt("replace"), attempt("recoveries")])
  expect(results.map(response => response.status()).sort()).toEqual([400, 429])
  await page.request.post("/api/auth/sign-out", { data: {} })
  await login(page, email)
  const verify = async () => page.request.post("/api/2fa/challenge", { data: { code: await otp(secret) } })
  const blocked = await verify()
  expect(blocked.status()).toBe(429)
  expect(blocked.headers()["retry-after"]).toBe("60")
  await page.goto("/profile")
  await page.locator("#challenge-code").fill(await otp(secret))
  await page.getByRole("button", { name: "Bestätigen", exact: true }).click()
  await expect(page.getByText(/Zu viele Versuche/).first()).toBeVisible()
  await db.twofaWindow.update({ where: { userId }, data: { resetAt: new Date(0) } })
  expect((await verify()).status()).toBe(200)
})
