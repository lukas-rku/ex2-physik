import { randomBytes } from "node:crypto"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { createServer } from "node:net"
import { setTimeout as delay } from "node:timers/promises"
import dotenv from "dotenv"

dotenv.config({ path: ".env.test" })
// Prisma also loads .env; resolve the test environment first.
const { PrismaClient } = await import("@prisma/client")
const url = new URL(process.env.DATABASE_URL)
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
  throw new Error("Use a local PostgreSQL DATABASE_URL for the 2FA tests.")
}
// Nuxt migrates and seeds on startup. Never run these tests in the development schema.
const schema = "twofa_test_" + randomBytes(12).toString("hex")
url.searchParams.set("schema", schema)
const socket = createServer().listen(0, "127.0.0.1")
await once(socket, "listening")
const { port } = socket.address()
socket.close()
await once(socket, "close")
const baseURL = "http://127.0.0.1:" + port
const env = {
  ...process.env,
  DATABASE_URL: url.href,
  TWOFA_COOKIE_SECRET: randomBytes(32).toString("hex"),
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  DEV_REQUIRE_2FA: "true",
  NUXT_TRUSTED_ORIGINS: baseURL,
  BETTER_AUTH_URL: baseURL,
  NUXT_PUBLIC_API_BASE: baseURL + "/api/",
  NUXT_NODEMAILER_HOST: "127.0.0.1",
  NUXT_NODEMAILER_PORT: "1025",
}
const db = new PrismaClient({ datasourceUrl: url.href })
try {
  await db.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`)
  // Own the Nuxt process directly: a shell wrapper can leave it running on Windows.
  const server = spawn(process.execPath, [
    "node_modules/nuxt/bin/nuxt.mjs", "dev", "--no-fork", "--host", "127.0.0.1", "--port", String(port),
  ], { env, stdio: "inherit" })
  const closed = once(server, "close")
  try {
    const deadline = Date.now() + 120000
    while (true) {
      if (server.exitCode !== null || Date.now() > deadline) throw new Error("2FA test server failed to start")
      const response = await fetch(baseURL + "/api/2fa/status", { signal: AbortSignal.timeout(5000) }).catch(() => null)
      if (response?.ok && !(await response.json()).bypassed) break
      await delay(500)
    }
    const runner = spawn(process.execPath, [
      "node_modules/@playwright/test/cli.js", "test", "--config=playwright.2fa.config.ts",
    ], { env, stdio: "inherit" })
    const [exitCode] = await once(runner, "close")
    process.exitCode = exitCode ?? 1
  } finally {
    server.kill()
    await closed
    await db.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`)
  }
} finally {
  await db.$disconnect()
}
