#!/usr/bin/env bun
import { parseArgs } from "node:util"
import { chromium } from "@playwright/test"

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: "string", default: "http://localhost:8484" },
    today: { type: "string" },
    click: { type: "string", multiple: true, default: [] },
    width: { type: "string", default: "1720" },
    height: { type: "string", default: "1160" }
  }
})

const out = positionals[0]

if (!out) {
  console.error(
    'usage: bun scripts/screenshot.ts <out.png> [--url http://host:port] [--today YYYY-MM-DD] [--click "Button name"]...'
  )
  process.exit(1)
}

const browser = await chromium.launch()

const page = await browser.newPage({
  viewport: { width: Number(values.width), height: Number(values.height) }
})

if (values.today) {
  const today = values.today
  await page.addInitScript((d) => {
    Object.assign(globalThis, { __MEALOPS_TODAY__: d })
  }, today)
}

await page.goto(values.url, { waitUntil: "networkidle" })

await values.click.reduce(
  (previous, name) =>
    previous.then(async () => {
      await page.getByRole("button", { name }).click()
      await page.waitForTimeout(300)
    }),
  Promise.resolve()
)

await page.screenshot({ path: out })

await browser.close()

console.log(out)
