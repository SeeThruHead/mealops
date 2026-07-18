---
id: mea-njz6
status: open
deps: []
links: []
created: 2026-07-18T22:21:27Z
type: chore
priority: 2
assignee: Shane Keulen
tags: [docs, code-review]
---
# docs: record effect-smol clone URL + provisioning step for docs/effect-smol

CLAUDE.md:34 and docs/EFFECT-PATTERNS.md point the mandated reference at docs/effect-smol, which is gitignored with no recorded upstream (https://github.com/Effect-TS/effect-smol) or clone command. Fresh clones/CI/worktrees hit a missing dir with no way to restore it. Add the clone command to EFFECT-PATTERNS.md (or a bootstrap script).

