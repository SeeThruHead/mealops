---
id: mea-r9wl
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: bug
priority: 1
assignee: Shane Keulen
tags: [code-review, services]
---
# vendors: block removal while ingredients reference it

removeVendor leaves dangling preferredVendor; ordersPropose silently drops those shortfalls. Fail VendorInUse when referenced; RPC maps to RpcFailure.

