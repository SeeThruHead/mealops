---
id: mea-l122
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: bug
priority: 2
assignee: Shane Keulen
tags: [code-review, services]
---
# procurement: guard recordArrival against re-arrival

No state check; re-arriving an Arrived order resurrects consumed stock. Fail OrderAlreadyArrived.

