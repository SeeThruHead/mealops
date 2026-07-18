---
id: mea-c391
status: closed
deps: []
links: []
created: 2026-07-18T22:21:27Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [cli, code-review]
---
# cli: reject --json + --file passed together

apps/cli/src/main.ts:88 — decodePayload silently prefers --json over --file when both are present; a stale --json from shell history silently wins over a freshly edited file. Fail loudly on the ambiguous combination.


## Notes

**2026-07-18T22:29:14Z**

decodePayload rejects json+file together with a clear message. Bonus in same theme: payload failures are now a tagged PayloadError caught at top level and printed as 'payload rejected: <reason>' with exit 1 — no more fiber stack traces for bad JSON/schema rejects either.
