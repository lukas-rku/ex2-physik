import { appendFile, readFile } from "node:fs/promises"

const envFile = ".env.development"

try {
  const contents = await readFile(envFile, "utf8")
  // Keep active values and existing commented options untouched.
  if (!/^[ \t]*(?:#[ \t]*)?(?:export[ \t]+)?DEV_REQUIRE_2FA[ \t]*=/m.test(contents)) {
    const newline = contents.includes("\r\n") ? "\r\n" : "\n"
    const separator = !contents || contents.endsWith("\n") ? "" : newline
    await appendFile(envFile, [
      separator + "# Uncomment to test the full 2FA flow with npm run dev.",
      "# DEV_REQUIRE_2FA=true",
      "",
    ].join(newline))
  }
} catch (error) {
  // Don't create an incomplete env file or block startup for a documentation hint.
  if (error.code !== "ENOENT") {
    console.warn(`Could not add the 2FA option to ${envFile} (${error.code}). See README.md.`)
  }
}
