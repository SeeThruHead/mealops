---
id: mea-go0k
status: closed
deps: []
links: []
created: 2026-07-19T00:12:24Z
type: bug
priority: 0
assignee: Shane Keulen
tags: [code-review, persistence]
---
# persistence: transactional replaceAll (pantry wipe risk)

index.ts:225 deletes all stock then loop-inserts with no transaction; failure mid-loop destroys the pantry. Kitchen.cookMeal calls it every cook. Wrap in a SQL transaction.

