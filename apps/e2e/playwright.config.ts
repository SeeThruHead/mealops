import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://localhost:8493",
    trace: "retain-on-failure"
  },
  webServer: {
    command:
      "pnpm --dir ../web run build && rm -f /tmp/mealops-e2e.db* && MEALOPS_DB=/tmp/mealops-e2e.db PORT=8493 bun run ../server/src/main.ts",
    url: "http://localhost:8493/api/health",
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    reuseExistingServer: false,
    timeout: 120_000
  }
})
