import type { TwofaStatus } from "~~/shared/types/TwofaStatus.type"

// Public pages render with guest permissions while 2FA is pending. The API checks experiment visibility.
const publicPages = new Set([
  "index", "experiments", "experiments-slug", "legal-slug", "register", "reset-password",
  "2fa-help", // The static setup guide must be readable before 2FA is complete.
])

export default defineNuxtRouteMiddleware(async (to) => {
  if (!to.matched.length || publicPages.has(String(to.name))) return

  const fetch = useRequestFetch()
  const onTwofaPage = to.path === "/2fa/setup" || to.path === "/2fa/challenge"
  const onLogin = to.name === "login"
  if (!onTwofaPage && !onLogin) {
    // Both guests and password-only sessions appear anonymous to protected APIs.
    const session = await fetch("/api/auth/get-session", { cache: "no-store" })
    if (session) return
  }

  const status = await fetch<TwofaStatus>("/api/2fa/status", { cache: "no-store" })
  const redirect = getRedirectTarget(onTwofaPage || onLogin ? to.query.redirect ?? null : to.fullPath)
  const target = pendingTwofaRoute(status, redirect)
  if (target) {
    if (to.path !== target.path) return navigateTo(target, { replace: true })
    return
  }
  if (onLogin) return
  if (!onTwofaPage) return navigateTo(loginRoute(redirect), { replace: true })

  if (status.bypassed) return navigateTo("/profile", { replace: true })
  // The setup API, not the URL, checks the session's authorization to replace 2FA.
  if (to.path === "/2fa/setup" && to.query.replace === "1" && status.enabled && !status.required) return

  return navigateTo(status.enabled ? "/profile" : loginRoute(redirect), { replace: true })
})
