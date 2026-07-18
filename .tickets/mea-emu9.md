---
id: mea-emu9
status: closed
deps: []
links: []
created: 2026-07-18T02:40:39Z
type: chore
priority: 2
assignee: Shane Keulen
---
# dx: single 'moon :check' aggregate (typecheck+unit+storybook+e2e) + CI on Forgejo

One command runs the entire verification matrix with moon caching; wire into Forgejo Actions once repo is pushed.


## Notes

**2026-07-18T04:51:31Z**

moon :check green locally (19 tasks, full cache replay 97ms). Forgejo workflow at .forgejo/workflows/ci.yml — runs-on: docker label + node:22 container; verify runner label when the repo is pushed to forgejo.sthloc.vip.
