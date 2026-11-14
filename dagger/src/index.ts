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
    source: Directory,
    npmRegistry = "https://registry.npmjs.org/",
    aptMirror = "",
    filesCache = "",
    moonRegistry = ""
  ): Promise<string> {
    return dag
      .container()
      .from("node:22-bookworm")
      .withEnvVariable("NPM_CONFIG_REGISTRY", npmRegistry)
      .withEnvVariable("COREPACK_NPM_REGISTRY", npmRegistry)
      .withEnvVariable("APT_MIRROR", aptMirror)
      .withEnvVariable("MOON_BUILTIN_REGISTRY_HOST", moonRegistry)
      .withEnvVariable("PROTO_BUILTIN_REGISTRY_HOST", moonRegistry)
      .withEnvVariable("MOON_TOOLCHAIN_FORCE_GLOBALS", "true")
      .withMountedCache("/root/.local/share/pnpm", dag.cacheVolume("mealops-pnpm"))
      .withMountedCache("/root/.bun/install/cache", dag.cacheVolume("mealops-bun"))
      .withMountedCache("/ms-playwright", dag.cacheVolume("mealops-playwright"))
      .withEnvVariable("PLAYWRIGHT_BROWSERS_PATH", "/ms-playwright")
      .withEnvVariable("PLAYWRIGHT_DOWNLOAD_HOST", filesCache === "" ? "" : `${filesCache}/playwright`)
      .withExec([
        "sh",
        "-c",
        '[ -z "$APT_MIRROR" ] || sed -i "s#http://deb.debian.org#$APT_MIRROR#g" /etc/apt/sources.list.d/debian.sources && apt-get update -qq && apt-get install -y -qq unzip >/dev/null'
      ])
      .withExec(["npm", "install", "--global", "bun", "@moonrepo/cli"])
      .withExec(["corepack", "enable"])
      .withMountedDirectory("/repo", source)
      .withWorkdir("/repo")
      .withExec(["pnpm", "install", "--frozen-lockfile"])
      .withExec(["pnpm", "--dir", "apps/e2e", "exec", "playwright", "install", "--with-deps", "chromium"])
      .withExec(["moon", "run", ":check"])
      .stdout()
  }
}
