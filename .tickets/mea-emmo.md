---
id: mea-emmo
status: closed
deps: []
links: []
created: 2026-07-19T00:14:46Z
type: chore
priority: 3
assignee: Shane Keulen
tags: [tooling, testing]
---
# testing: audit storybook play tests + vitest coverage

Ensure packages/ui storybook addon-vitest suite runs in check matrix; fill gaps for new components; confirm every package has a test task.


## Notes

**2026-07-19T00:41:19Z**

Audit result: domain 47 (incl. property suite), services 29, persistence 20, ui 61 storybook play tests (all 22 story files covered), e2e 12, cli 3 (new). Server stays test-less by design: thin composition root, exercised end-to-end by apps/e2e.
