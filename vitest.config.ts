import { randomBytes } from "node:crypto"
import { defineVitestConfig } from "@nuxt/test-utils/config"
import AutoImport from "unplugin-auto-import/vite"

export default defineVitestConfig({
  plugins: [
    AutoImport({
      imports: [
        "vue",
        "vitest",
      ],
      dirs: [
        "./server/utils",
      ],
      dts: true,
    }),
  ],
  test: {
    env: { TWOFA_COOKIE_SECRET: randomBytes(32).toString("hex") },
    root: "./",
    dir: "./tests/",
    exclude: ["**/e2e/**"],
    environment: "nuxt",
    setupFiles: ["./tests/unit/setup.ts"],
    coverage: {
      reportsDirectory: "./coverage",
      provider: "istanbul",
      include: ["server/**", "shared/**"],
      reporter: ["text", "html", "json", "lcovonly"],
    },
  },
})
