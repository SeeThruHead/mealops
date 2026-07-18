---
id: mea-8kda
status: in_progress
deps: []
links: []
created: 2026-07-18T05:32:00Z
type: task
priority: 1
assignee: Shane Keulen
---
# dark mode: actually works everywhere

Stakeholder: 'dark mode still doesn't work at all.' Diagnose properly with Playwright screenshots, not assumptions. Known holes: (a) concept mocks + several components hardcode light hexes (tokens.ground #FAF6F0, borders, ink) so scheme flip does nothing; (b) app SchemeToggle flips Mantine scheme but surfaces using tokens.* stay light; (c) storybook toolbar now flips the attribute but stories look unchanged because of (a). Fix: introduce scheme-aware surface tokens (light-dark() or CSS vars set by ThemeRoot per scheme + palette), sweep every component/story for hardcoded surface hexes, add dark variants to buildTheme (per-palette dark ground/card/border/ink). Verify with Playwright screenshots of app + representative stories in both schemes and assert computed background colors differ.

## Acceptance Criteria

Playwright proof: app dashboard + pantry + recipes render dark surfaces in dark scheme; storybook stories flip visually; no hardcoded light-only surface hexes outside palettes.ts

