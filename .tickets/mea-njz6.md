---
id: mea-njz6
status: closed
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


## Notes

**2026-07-18T22:33:20Z**

Clone command (github.com/Effect-TS/effect-smol, shallow) documented at the top of docs/EFFECT-PATTERNS.md; CLAUDE.md points there when the dir is missing. Verified the URL matches the actual checkout's origin remote.
