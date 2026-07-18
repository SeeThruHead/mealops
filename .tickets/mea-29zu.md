---
id: mea-29zu
status: in_progress
deps: [mea-kfpc]
links: []
created: 2026-07-18T05:32:00Z
type: task
priority: 1
assignee: Shane Keulen
parent: mea-tyb9
---
# dashboard: build v3 as the real main view

Turn the signed-off Round 3 V3 (with mea-fix amendments) into the production dashboard: real components in packages/ui (DashboardShell, OpsPane, ActionPane w/ inline-expandable RecipeDetail, TemporalPane w/ month calendar + focus lenses, DayStrip) fed by real data through thin containers (planAtom, pantryForecastAtom, guidanceAtom, householdAtom, recipesAtom, orders from plan). Dashboard becomes the LANDING view; nav slims to Dashboard + drill-ins (Pantry, Recipes, Orders, Journal, Settings remain as focus views); cooking mode is a real state (middle pane fullscreen, recipes auto-expanded, esc/back returns). Month calendar renders real plan data (planned dots, cooked dimming, markers) and drives the action pane day. Supersedes mea-tzo6 + mea-ux8b (desktop part); mobile grocery view stays a later ticket. e2e: landing shows dashboard, calendar day click changes action pane, cook from dashboard consumes stock, cooking mode journey.

## Acceptance Criteria

Dashboard is the default view at /, fed by live data, all three panes + day strip working, cooking mode e2e green, storybook stories + play tests for each new pure component


## Notes

**2026-07-18T05:40:09Z**

CONTRACT: dashboard components are pure — they take  as a prop; containers pass today() (user computer clock, America/Toronto). Hardcoded dates allowed ONLY in stories/mocks (pinned to 2026-07-18).

**2026-07-18T05:40:21Z**

Correction to prior note: the missing words are 'today: DateISO' — components take today: DateISO as a prop.
