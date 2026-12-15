export default defineEventHandler((event) => {
  // Never log query strings or password-reset tokens embedded in auth paths.
  const { pathname } = getRequestURL(event)
  const path = pathname.startsWith("/api/auth/") ? "/api/auth/*" : pathname
  logger.debug(`${event.method} ${path}`, { label: "route" })
})
