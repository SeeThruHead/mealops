import { dag, Directory, argument, object, func } from "@dagger.io/dagger"

@object()
export class MealopsCi {
  @func()
  async check(
    @argument({
      ignore: [
        ".git",
        "**/node_modules",
        "**/dist",
        "docs/effect-smol",
        "**/storybook-static",
        "**/test-results",
        "**/playwright-report",
        ".moon/cache",
        "*.db",
        "*.db-wal",
        "*.db-shm"
      ]
    })
    source: Directory
  ): Promise<string> {
    return dag
      .container()
      .from("node:22-bookworm")
      .withMountedCache("/root/.local/share/pnpm", dag.cacheVolume("mealops-pnpm"))
      .withMountedCache("/root/.bun/install/cache", dag.cacheVolume("mealops-bun"))
      .withMountedCache("/ms-playwright", dag.cacheVolume("mealops-playwright"))
      .withEnvVariable("PLAYWRIGHT_BROWSERS_PATH", "/ms-playwright")
      .withExec(["sh", "-c", "apt-get update -qq && apt-get install -y -qq unzip >/dev/null"])
      .withExec(["sh", "-c", "curl -fsSL https://bun.sh/install | bash"])
      .withExec(["sh", "-c", "curl -fsSL https://moonrepo.dev/install/moon.sh | bash"])
      .withEnvVariable(
        "PATH",
        "/root/.bun/bin:/root/.moon/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
      )
      .withExec(["corepack", "enable"])
      .withMountedDirectory("/repo", source)
      .withWorkdir("/repo")
      .withExec(["pnpm", "install", "--frozen-lockfile"])
      .withExec(["pnpm", "--dir", "apps/e2e", "exec", "playwright", "install", "--with-deps", "chromium"])
      .withExec(["moon", "run", ":check"])
      .stdout()
  }
}
