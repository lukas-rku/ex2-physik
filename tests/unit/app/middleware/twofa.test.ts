import { beforeEach, describe, expect, it, vi } from "vitest"
import { mockNuxtImport } from "@nuxt/test-utils/runtime"
import middleware from "~~/app/middleware/twofa.global"

const { request, navigate } = vi.hoisted(() => ({ request: vi.fn(), navigate: vi.fn() }))
mockNuxtImport("useRequestFetch", () => () => request)
mockNuxtImport("navigateTo", () => navigate)

function visit(name: string, fullPath: string, query = {}) {
  const route = { name, path: fullPath.split("?")[0], fullPath, query, matched: [{}] } as Parameters<typeof middleware>[0]
  return middleware(route, route)
}

describe("resuming a pending 2FA login", () => {
  beforeEach(() => {
    request.mockReset()
    navigate.mockClear()
  })

  it.each([
    [{ setupRequired: true, required: false }, "/2fa/setup"],
    [{ setupRequired: false, required: true }, "/2fa/challenge"],
    [{ setupRequired: false, required: false }, "/login"],
    [{ bypassed: true, setupRequired: false, required: false }, "/login"],
  ] as const)("routes an anonymous session with status %j to %s", async (status, path) => {
    request.mockResolvedValueOnce(null).mockResolvedValueOnce(status)
    const redirect = "/profile?tab=account&redirect=/other"
    await visit("profile", redirect)
    expect(request).toHaveBeenNthCalledWith(1, "/api/auth/get-session", { cache: "no-store" })
    expect(request).toHaveBeenNthCalledWith(2, "/api/2fa/status", { cache: "no-store" })
    expect(navigate).toHaveBeenCalledWith({ path, query: { redirect } }, { replace: true })
  })

  it("resumes a private experiment login without asking for the password again", async () => {
    request.mockResolvedValueOnce({ required: true })
    const redirect = "/experiments/my-draft"
    await visit("login", "/login", { redirect })
    expect(navigate).toHaveBeenCalledWith({ path: "/2fa/challenge", query: { redirect } }, { replace: true })
  })

  it("does not redirect guests away from login or loop on the challenge", async () => {
    request.mockResolvedValueOnce({ required: false, setupRequired: false }).mockResolvedValueOnce({ required: true })
    await visit("login", "/login")
    await visit("2fa-challenge", "/2fa/challenge")
    expect(navigate).not.toHaveBeenCalled()
  })

  it("leaves public pages and verified sessions alone", async () => {
    await visit("experiments-slug", "/experiments/public")
    expect(request).not.toHaveBeenCalled()
    request.mockResolvedValueOnce({ user: { id: "verified" } })
    await visit("profile", "/profile")
    expect(request).toHaveBeenCalledOnce()
    expect(navigate).not.toHaveBeenCalled()
  })
})
