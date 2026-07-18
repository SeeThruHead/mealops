# MealOps — development principles

Read alongside: `DESIGN.md` (event storm), `AGENT.md` (planning-agent ritual),
`docs/EFFECT-PATTERNS.md` (Effect v4 idioms, vendored effect-smol reference),
`docs/DOMAIN-AUDIT.md` + `design/AUDIT-2026-07.md` (standing audits with tickets).

## Domain modeling — the prime directive

**Make illegal states unrepresentable.** (Wlaschin, *Domain Modeling Made
Functional* — the house style.)

- **Choices over booleans.** A boolean that has rules around it is a union in
  disguise. `cooked: true` that forgets *when* is a bug in the model, not the
  code. Model `Planned | Cooked { on }`, never a flag plus documentation.
- **Wrapper/branded types over primitives.** Email ≠ string, Grams ≠ number,
  VendorId ≠ string. Constructors validate; after construction, never re-check.
- **User data is not vocabulary.** Never hardcode one household's world into
  literals (the Vendor mistake: `Literals(["voila", ...])`). Closed literal
  unions are for *domain* vocabulary only (MealSlot, CookKind). If another
  user could plausibly have a different set, it's an entity with a repo.
- **Optional-plus-optional is usually a union.** `{status, eta?}` let a
  proposed order carry an ETA. If fields only make sense together, they're
  one arm of a tagged union.
- **No ghost ids.** Never fabricate ids (`leftover-${id}`) to shoehorn one
  concept into another's shape — add an arm to a union instead.
- Services first → repos derived from services → tables derived from repos.
  Never database-first. Business logic must be readable by a layman through
  the type system.

## Architecture (settled — don't relitigate)

- pnpm monorepo + moon (`moon run :check` = full matrix). Bun is the RUNTIME,
  pnpm is the INSTALLER — never `bun install`.
- Effect v4 latest beta everywhere; consult `docs/effect-smol` for
  patterns before writing new backend/atom code (gitignored — if missing,
  provision per the top of `docs/EFFECT-PATTERNS.md`). `Effect.fn` spans on every
  service method (`withSpans`). OTEL front-to-back, gated on `MEALOPS_OTLP`.
- RPC: `effect/unstable/rpc` with **ndjson serialization** (framed; plain json
  breaks on chunked HTTP). Domain errors flatten to `RpcFailure{reason}`.
- Frontend: pure Mantine components in `packages/ui` (Storybook +
  addon-vitest play tests, browser mode); thin containers in `apps/web` wire
  Effect Atom (`appRuntime.atom` queries + `appRuntime.fn` mutations with
  reactivity keys). Persistence: `@effect/sql-sqlite-bun`, aggregate-JSON
  docs, dual-backend contract tests (in-memory + sqlite `:memory:`).
- Auth is Tailscale/forward-auth headers. No login screen. The planning agent
  keeps NO state outside the app.

## Design system (stakeholder-settled taste)

- Light-first, posh, quiet: serif display (Fraunces) for titles, Inter for
  everything else. One accent doing the interactive work. NO emoji in UI, no
  decorative gradients in data views (hero gradients are the recipe image
  slot only, with dark-scheme stops).
- **Theme tokens only.** Components never hardcode surface hexes — Mantine
  CSS vars + the role tuples (terracotta/sage/amber/stone are ROLES filled by
  whichever palette; `buildTheme(paletteKey)` + `surfaceResolver` carry
  light AND dark). If a new surface color is needed, it goes in palettes.ts.
- Dashboard contract: 3 fixed full-height panes — ops (state) | action
  (scrollable, the only scrolling pane; zero temporal content; recipes expand
  inline; cooking mode fullscreens with recipes open) | temporal (month
  calendar drives the action day + focus lenses) — plus the today-forward
  day strip (fixed-width info-dense cards, past behind a hover chevron,
  hidden scrollbars).
- Copy: humanized dates ("week of July 19", never raw ISO in visible text);
  fixed panes must BUDGET their content (caps + "+N more"), never clip;
  zero-stock forecast lines say what's *needed*, never "0 → 0".
- `today` comes from the user's computer clock via `today()` in containers;
  components take `today` as a prop. Hardcoded dates are allowed ONLY in
  stories/mocks (pinned world: 2026-07-18).

## Working agreements (learned the hard way)

- **Verify visual claims with Playwright screenshots, not assumptions.** Every
  design change: screenshot before claiming done. Storybook iframe URL +
  `globals=colorScheme:dark` for scheme checks.
- Tickets via `tk`; one ticket per loop iteration; commit + `tk close` each.
  Stakeholder-choice work = build mocks in Storybook, note asking for the
  pick, move on. Feedback arrives blunt and mid-turn — fold it in immediately.
- Selector philosophy (RTL): role/label/text first, testid escape hatch,
  never css/xpath. Give action buttons accessible names that include their
  subject (`Cook: Pad krapow`).
- e2e (`apps/e2e`) rebuilds the web bundle before serving (stale-dist bug,
  found the hard way); deterministic dates via `__MEALOPS_TODAY__` init
  script; seeds are idempotent (WeekAlreadyPlanned tolerated).
- After changing server/web code, rebuild + restart the dev server
  (localhost:8484, `mealops-dev.db`) so the stakeholder sees current code.
- Storybook play tests must leave stories in their default visual state
  (a test that toggles state and walks away confuses the reviewer).
