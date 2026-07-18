---
id: mea-si9z
status: closed
deps: []
links: []
created: 2026-07-18T22:21:27Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [cli, code-review]
---
# cli: normalize --url trailing slash before appending /rpc

apps/cli/src/main.ts:59 — ${url}/rpc with MEALOPS_URL=http://host:8484/ posts to //rpc; server only matches /rpc and /rpc/. Strip trailing slashes (or normalize server-side too). Every command 404s otherwise.


## Notes

**2026-07-18T22:23:08Z**

Fixed by stripping trailing slashes in withRpc before building ${base}/rpc. Verified live: --url http://localhost:8484/ now works (previously //rpc -> 404). Server-side normalization in apps/server/main.ts left as-is.
