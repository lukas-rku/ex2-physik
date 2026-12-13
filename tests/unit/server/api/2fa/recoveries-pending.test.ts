// @vitest-environment node

import { generateTOTP } from "@epic-web/totp"
import { createApp, createError, createRouter, eventHandler, getCookie, readBody, setResponseHeader, toWebHandler, useSession } from "h3"
import { beforeEach, describe, expect, it, vi } from "vitest"
import generateRecoveries from "~~/server/api/2fa/recoveries.post"
import readRecoveries from "~~/server/api/2fa/recoveries.get"
import confirmRecoveries from "~~/server/api/2fa/recoveries.delete"
import { users } from "~~/tests/helpers/auth"

vi.mock("~~/server/utils/auth", () => ({
  getUserOrThrowError: () => users.user,
}))

vi.stubGlobal("getCookie", getCookie)
vi.stubGlobal("setResponseHeader", setResponseHeader)
vi.stubGlobal("readBody", readBody)
vi.stubGlobal("createError", createError)
vi.stubGlobal("useSession", useSession)

const record = {
  id: users.user.id,
  twoFactorEnabled: true,
  twoFactorSecret: "JBSWY3DPEHPK3PXP",
  twoFactorRecoveryCodes: [] as string[],
}

const endpoint = "http://localhost/api/2fa/recoveries"
const app = createApp()
app.use(eventHandler((event) => {
  event.context.twofaSessionToken = event.headers.get("x-test-login") ?? "original-login"
}))
app.use(createRouter()
  .get("/api/2fa/recoveries", eventHandler(readRecoveries))
  .post("/api/2fa/recoveries", eventHandler(generateRecoveries))
  .delete("/api/2fa/recoveries", eventHandler(confirmRecoveries)))
const handle = toWebHandler(app)

async function generate() {
  const { otp } = await generateTOTP({ secret: record.twoFactorSecret })
  const response = await handle(new Request(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code: otp }),
  }))
  expect(response.status, await response.clone().text()).toBe(200)
  expect(response.headers.get("cache-control")).toBe("no-store")
  const setCookie = response.headers.getSetCookie().at(-1)!
  const batch = await response.json() as { batchId: string, recoveryCodes: string[] }
  expect(setCookie).toContain("HttpOnly")
  expect(setCookie).not.toContain(batch.recoveryCodes[0])
  return { batch, cookie: setCookie.split(";")[0]! }
}

describe("Unconfirmed regenerated recovery codes", () => {
  beforeEach(() => {
    vi.stubEnv("TWOFA_ENABLED", "true")
    record.twoFactorRecoveryCodes = []
    prisma.user.findUnique = vi.fn().mockResolvedValue(record)
    prisma.user.updateMany = vi.fn().mockImplementation(({ data }) => {
      record.twoFactorRecoveryCodes = data.twoFactorRecoveryCodes
      return { count: 1 }
    })
  })

  it("restores the same codes on reload and removes the pending copy only after confirmation", async () => {
    const { batch, cookie } = await generate()
    const activeHashes = [...record.twoFactorRecoveryCodes]
    const load = () => handle(new Request(endpoint, { headers: { cookie } }))
    const confirm = (saved: boolean, batchId = batch.batchId) => handle(new Request(endpoint, {
      method: "DELETE",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ saved, batchId }),
    }))

    expect(activeHashes).toHaveLength(batch.recoveryCodes.length)
    expect(await (await load()).json()).toEqual({ pending: batch })
    expect((await confirm(false)).status).toBe(400)
    expect((await confirm(true, "outdated-batch")).status).toBe(409)
    expect(await (await load()).json()).toEqual({ pending: batch })

    const confirmation = await confirm(true)
    expect(await confirmation.json()).toEqual({ confirmed: true })
    const clearedCookie = confirmation.headers.getSetCookie().at(-1)!.split(";")[0]!
    expect(clearedCookie).toBe("twofa_recoveries=")
    expect(await (await handle(new Request(endpoint, { headers: { cookie: clearedCookie } }))).json()).toEqual({ pending: null })
    expect(record.twoFactorRecoveryCodes).toEqual(activeHashes)
  })

  it("does not restore codes in a different login or after the codes were replaced", async () => {
    const { cookie } = await generate()
    const otherLogin = await handle(new Request(endpoint, { headers: { cookie, "x-test-login": "other-login" } }))
    expect(await otherLogin.json()).toEqual({ pending: null })
    record.twoFactorRecoveryCodes = ["replacement-hash"]
    const replaced = await handle(new Request(endpoint, { headers: { cookie } }))
    expect(await replaced.json()).toEqual({ pending: null })
  })
})
