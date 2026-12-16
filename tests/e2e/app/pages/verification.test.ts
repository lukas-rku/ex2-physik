import { test, expect } from "@playwright/test"
import { v4 as uuidv4 } from "uuid"

test.describe("E-Mail verification", () => {
  test("should work", async ({ page, hasTouch }) => {
    const id = uuidv4()
    const name = `user-${id}`
    const email = `${id}@test.test`
    const emailRegex = new RegExp(`^${id}@test\\.test$`)

    await page.goto("http://localhost:3000/register", { waitUntil: "networkidle" })
    await page.locator("#email").click()
    await page.locator("#email").fill(email)
    await page.locator("#name").click()
    await page.locator("#name").fill(name)
    await page.locator("#password").click()
    await page.locator("#password").fill("1Passwort")
    await page.locator("#confirmPassword").click()
    await page.locator("#confirmPassword").fill("1Passwort")
    await page.getByLabel("Ich akzeptiere die").click()
    await page.getByRole("button", { name: "Registrieren" }).click()
    await expect(page.locator("div").filter({ hasText: emailRegex }).locator("span")).toBeVisible()
    await expect(page.getByText("E-Mail ist nicht verifiziert")).toBeVisible()
    await page.getByRole("button", { name: "E-Mail verifizieren" }).click()
    await expect(page.getByRole("alert", { name: "E-Mail wurde versendet" })).toBeVisible()

    await page.goto("http://localhost:8025/", { waitUntil: "networkidle" })
    // Sign-up and the button both send a verification mail, newest is on top
    await page.getByRole("link", { name: `email@test.test To: ${email}` }).first().click()
    const page1Promise = page.waitForEvent("popup")
    await page.locator("#preview-html").contentFrame().getByRole("link", { name: "E-Mail bestätigen" }).click()
    const page1 = await page1Promise
    await page1.goto("/profile", { waitUntil: "networkidle" })
    await expect(page1.getByRole("main")).toMatchAriaSnapshot(`
    - text: US
    - paragraph: ${name}
    - paragraph: ${email}
    - button "Name oder E-Mail ändern"
    - button "Passwort ändern"
    `)
    await expect(page1.getByRole("button", { name: "E-Mail verifizieren" })).toHaveCount(0)
    const verifiedIcon = page1.locator("div").filter({ hasText: emailRegex }).locator("span")
    await expect(verifiedIcon).toBeVisible()
    // Desktop: hover card on hover, touch devices: popover on tap
    if (hasTouch) {
      await verifiedIcon.click()
    } else {
      await verifiedIcon.hover()
    }
    await expect(page1.getByText("E-Mail ist verifiziert")).toBeVisible()
  })
})
