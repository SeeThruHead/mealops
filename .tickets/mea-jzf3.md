---
id: mea-jzf3
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: feature
priority: 2
assignee: Shane Keulen
tags: [code-review, domain]
---
# planning: validate WeekPlan internals at the schema

Meals outside week, dup ids, dangling dependsOn all accepted. Schema checks: meal dates in week, task dates in [weekStart-7, weekEnd], unique ids, dependsOn resolves. Tolerate pre-week tasks (brownie case).

