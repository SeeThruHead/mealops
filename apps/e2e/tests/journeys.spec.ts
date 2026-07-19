import { execSync } from "node:child_process"
import { expect, test } from "@playwright/test"

/**
 * End-to-end journeys against the real server + real SQLite, seeded through
 * the RPC API exactly as the planning agent seeds it.
 *
 * Selector philosophy (RTL): accessible role/label/text first; testid only as
 * an escape hatch; never CSS or XPath.
 */

test.beforeAll(() => {
  try {
    execSync("bun run ../../server/scripts/seed-week1.ts", {
      cwd: import.meta.dirname,
      env: { ...process.env, MEALOPS_URL: "http://localhost:8493" },
      stdio: "pipe"
    })
  } catch (e) {
    const out = String((e as { stderr?: Buffer }).stderr ?? "")
    // an already-seeded database is a fine starting state
    if (!out.includes("WeekAlreadyPlanned")) throw e
  }
})

test("app shell loads with nav and identity", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByText("MealOps", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Pantry" })).toBeVisible()
})

test("recipes from the seeded week are browsable with full detail", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("navigation").getByRole("button", { name: "Recipes" }).click()
  await expect(page.getByRole("heading", { name: "Recipes" })).toBeVisible()
  await page.getByRole("button", { name: "Open recipe: Pad krapow (freezer chicken)" }).click()
  await expect(page.getByText("Wok screaming hot: chicken, sauce, basil off-heat.")).toBeVisible()
  await expect(page.getByText(/580 kcal · 46g protein \/ serving/)).toBeVisible()
})

test("pantry shows the freezer burn-down state", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("navigation").getByRole("button", { name: "Pantry" }).click()
  await page.getByText(/Freezer · /).click()
  await expect(page.getByText("Chicken breasts")).toBeVisible()
  await expect(page.getByText("eat me down").first()).toBeVisible()
})

test("orders page shows the derived vendor orders", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("navigation").getByRole("button", { name: "Orders" }).click()
  await expect(page.getByRole("heading", { name: /Orders — week of July 19/ })).toBeVisible()
  await expect(page.getByRole("heading", { name: /Voilà/ })).toBeVisible()
  await expect(page.getByRole("heading", { name: /Fishmonger/ })).toBeVisible()
})

test("guidance edits persist across reload", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("navigation").getByRole("button", { name: "Settings" }).click()
  const kcal = page.getByLabel("Calorie target (kcal/day)")
  await expect(kcal).toHaveValue("1800")
  await kcal.fill("1900")
  await page.getByRole("button", { name: "Save guidance" }).click()
  await page.reload()
  await page.getByRole("navigation").getByRole("button", { name: "Settings" }).click()
  await expect(page.getByLabel("Calorie target (kcal/day)")).toHaveValue("1900")
})

test("journal notes write through and appear in the timeline", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("navigation").getByRole("button", { name: "Journal" }).click()
  await expect(page.getByText(/Seeded week 1/)).toBeVisible()
  await page.getByRole("textbox", { name: "New note" }).fill("e2e: bought a brisket off-plan")
  await page.getByRole("button", { name: "Add note" }).click()
  await expect(page.getByText("e2e: bought a brisket off-plan")).toBeVisible()
})

test("dashboard lands as the main view; calendar drives the action pane", async ({ page }) => {
  await page.addInitScript(() => {
    ;(globalThis as { __MEALOPS_TODAY__?: string }).__MEALOPS_TODAY__ = "2026-07-20"
  })
  await page.goto("/")
  // three-pane landing: ops rail, action pane, temporal pane, day strip
  await expect(page.getByText("PANTRY", { exact: true })).toBeVisible()
  await expect(page.getByText("Monday, July 20")).toBeVisible()
  await expect(page.getByText("July 2026")).toBeVisible()
  await expect(page.getByRole("button", { name: "Strip: Mon 20" })).toBeVisible()
  // month calendar click swaps the action pane day
  await page.getByRole("button", { name: "View 2026-07-22" }).click()
  await expect(page.getByText("Wednesday, July 22")).toBeVisible()
  // inline recipe expansion in the action pane
  await page.getByRole("button", { name: "Toggle recipe: Pad krapow (freezer chicken)" }).click()
  await expect(page.getByText("Smash garlic + chilies.")).toBeVisible()
})

test("cooking mode fullscreens the action pane with recipes open", async ({ page }) => {
  await page.addInitScript(() => {
    ;(globalThis as { __MEALOPS_TODAY__?: string }).__MEALOPS_TODAY__ = "2026-07-22"
  })
  await page.goto("/")
  await page.getByRole("button", { name: "Cooking mode" }).click()
  await expect(page.getByText("PANTRY", { exact: true })).not.toBeVisible()
  await expect(page.getByText(/wok/i).first()).toBeVisible()
  await page.getByRole("button", { name: "Exit cooking mode" }).click()
  await expect(page.getByText("PANTRY", { exact: true })).toBeVisible()
})

test("cooking Monday's braise consumes stock; cooked food is not stock", async ({ page }) => {
  await page.addInitScript(() => {
    ;(globalThis as { __MEALOPS_TODAY__?: string }).__MEALOPS_TODAY__ = "2026-07-20"
  })
  await page.goto("/")
  await expect(page.getByText("Monday, July 20")).toBeVisible()
  await page.getByRole("checkbox", { name: "Cook: Dutch-oven chuck braise" }).click()
  await expect(page.getByRole("checkbox", { name: "Cook: Dutch-oven chuck braise" })).toBeChecked()
  await page.getByRole("navigation").getByRole("button", { name: "Pantry" }).click()
  await expect(page.getByRole("heading", { name: "Pantry" })).toBeVisible()
  await expect(page.getByText("Dutch-oven chuck braise")).not.toBeVisible()
})

test("completing the butcher task unblocks the stock task in the prep chain", async ({ page }) => {
  await page.addInitScript(() => {
    ;(globalThis as { __MEALOPS_TODAY__?: string }).__MEALOPS_TODAY__ = "2026-07-19"
  })
  await page.goto("/")
  // Monday's stock task is blocked until Sunday's butchering is done
  await page.getByRole("button", { name: "View 2026-07-20" }).click()
  await expect(page.getByText("blocked")).toHaveCount(2)

  await page.getByRole("button", { name: "View 2026-07-19" }).click()
  await page.getByRole("checkbox", { name: /Butcher the whole chicken/ }).click()
  await expect(page.getByRole("checkbox", { name: /Butcher the whole chicken/ })).toBeChecked()

  await page.getByRole("button", { name: "View 2026-07-20" }).click()
  await expect(page.getByText("Pressure-cook carcass stock").first()).toBeVisible()
  // the stock task unblocked; only the downstream braise task remains blocked
  await expect(page.getByText("blocked")).toHaveCount(1)
})

test("palette choice persists across reload", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("navigation").getByRole("button", { name: "Settings" }).click()
  await expect(page.getByRole("button", { name: "Palette: Hearth" })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Palette: Oxblood" }).click()
  await expect(page.getByRole("button", { name: "Palette: Oxblood" })).toHaveAttribute("aria-pressed", "true")
  await page.reload()
  await page.getByRole("navigation").getByRole("button", { name: "Settings" }).click()
  await expect(page.getByRole("button", { name: "Palette: Oxblood" })).toHaveAttribute("aria-pressed", "true")
  // leave the flagship look for the other journeys
  await page.getByRole("button", { name: "Palette: Hearth" }).click()
})

test("vendors are user data: add one, see it in orders context, remove it", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("navigation").getByRole("button", { name: "Settings" }).click()
  await expect(page.getByText("Voilà")).toBeVisible()
  await page.getByRole("textbox", { name: "Add vendor" }).fill("Costco")
  await page.getByRole("button", { name: "Add" }).click()
  await expect(page.getByRole("textbox", { name: "Lead days for Costco" })).toHaveValue("2 d")
  await page.reload()
  await page.getByRole("navigation").getByRole("button", { name: "Settings" }).click()
  await expect(page.getByText("Costco")).toBeVisible()
  await page.getByRole("button", { name: "Remove Costco" }).click()
  await expect(page.getByText("Costco")).not.toBeVisible()
})
