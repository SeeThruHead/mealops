---
id: mea-hxff
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [code-review, web]
---
# web: today() uses computer clock, not hardcoded Toronto

lib.ts:8 pins America/Toronto; CLAUDE.md says user's computer clock. Drop timeZone option, keep en-CA format. (Web UTC journal bug fixed via server-generated timestamps ticket.)

