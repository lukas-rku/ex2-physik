import { getTwofaCookieSecret } from "../security/twofa-cookie-secret"

export default defineNitroPlugin(() => {
  // Fail before serving requests or running database startup tasks.
  getTwofaCookieSecret()
})
