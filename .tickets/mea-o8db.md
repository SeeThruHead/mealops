---
id: mea-o8db
status: closed
deps: []
links: []
created: 2026-07-19T04:13:22Z
type: chore
priority: 2
assignee: Shane Keulen
tags: [tooling]
---
# tooling: comments deleted codebase-wide, banned via global oxlint rule

All comments stripped from every ts/tsx (directives + shebangs preserved). lint/mealops-plugin.ts registers mealops/no-comments as an error through oxlint jsPlugins — enforced in every project's lint, no one-off scripts.

