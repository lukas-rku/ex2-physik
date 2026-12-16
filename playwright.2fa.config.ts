import { defineConfig } from "@playwright/test"

const baseURL = process.env.BETTER_AUTH_URL
if (!baseURL || !process.env.DATABASE_URL || !/^twofa_test_[a-f0-9]{24}$/.test(new URL(process.env.DATABASE_URL).searchParams.get("schema") ?? "")) {
  throw new Error("Run npm run test:e2e:2fa to create an isolated test schema.")
}

export default defineConfig({
  testDir: "./tests/twofa-e2e",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  // Traces and screenshots can contain QR secrets and recovery codes.
  use: { baseURL, browserName: "chromium", trace: "off", screenshot: "off", video: "off" },
})
