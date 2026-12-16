export function twofaErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "statusCode" in error && error.statusCode === 429) {
    return "Zu viele Versuche. Bitte warte eine Minute und versuche es erneut."
  }
  return fallback
}
