---
id: mea-6cvs
status: closed
deps: [mea-p911]
links: []
created: 2026-07-18T03:11:39Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-nnbh
---
# otel: services adopt Effect.fn for automatic spans on every service method

Rewrite all service method implementations (pantry/kitchen/planning/procurement/catalog/guidance/household) as Effect.fn('Service.method') so spans + args annotations come for free. Repos too.

