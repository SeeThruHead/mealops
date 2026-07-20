---
name: plan-week
description: Plan Shane's next week of meals in MealOps — full ritual from pantry truth to activated plan with macro-fitted days, make items, and orders. Use when Shane asks to plan the week, next week, or rework remaining days.
---

# Planning a week

MealOps holds the state; this skill holds the judgment. The output is an
ACTIVATED WeekPlan Shane can live from without talking to me.

## The ritual (AGENT.md is the contract; this is the method)

1. **Truth first**: `guidance show`, `journalTimeline` (what actually happened),
   `pantry list`, `plan show <today>`. Anything suspicious in the pantry gets
   CONFIRMED with Shane before it drives a decision — never trust residue.
2. **Burn-down + preservation scan**: freezer protein and aging produce set
   the week's spine. Anything that will turn before it's used becomes a
   `Make` item (pickle, sauce, stock — `plan add-make`) and the following
   days plan around spending the output.
3. **Macro-fit each day** with docs/FOOD-BLOCKS.md: proats breakfast + two
   savory meals (550–700 kcal, ≥45 g protein each) + nightly Creami pint
   ≈ targets. Vegetables are nearly free — pack them in. Flavor from the
   free-condiment list and make-sauce shelf.
4. **Habits fixed, flavors rotate**: Speedi nights, Demeyere one-pots, a
   braise repurposed 2–3 ways, cooks feeding next-day reheats (leftover
   banks make the zero-cook days). Rotate cuisines via the arsenal —
   don't serve the same glaze twice in a week.
5. **Structure**: cooks sized so reheats exist; prep items ONLY for
   time-separated work (freeze pints, cool quinoa, thaw moves) — stove work
   is recipe steps; desserts are no-cook menu items, not actions.
6. **Draft → orders → activate**: `plan draft` (WeekPlan JSON, items[] of
   Cook/Prep/Make), `plan propose-orders` (fold + par logic handles vendor
   economics), walk Shane through the week in plain words, `plan activate`
   once he nods. Never activate over blunt unresolved feedback.
7. **Journal the session** (`journal log`, author agent): what was decided,
   what was preserved, what needs buying and when.

## Verification

After activation: `plan show` for the week + a live screenshot
(`apps/e2e/scripts/screenshot.ts`) if anything UI-visible changed. The
week must be coherent on the dashboard, not just in JSON.
