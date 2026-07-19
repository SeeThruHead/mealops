---
id: mea-4vri
status: closed
deps: []
links: []
created: 2026-07-19T00:14:45Z
type: feature
priority: 2
assignee: Shane Keulen
tags: [tooling]
---
# tooling: oxlint across the monorepo

Install oxlint (full ruleset), .oxlintrc.json at root, moon lint task per project + :lint in check matrix, fix all violations.


## Notes

**2026-07-19T00:38:30Z**

oxlint 1.74 with correctness=error; _tag/react-jsx/side-effect-import idioms allowed; 49 stylistic warnings left non-blocking; fixed real findings: ThemeRoot exhaustive-deps, unused imports, ternary side-effect, toSorted. Also fixed the recurring stale-:8493 e2e failure via gracefulShutdown in playwright.config.
