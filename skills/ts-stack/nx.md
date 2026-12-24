# Nx Layer

Nx runs and caches the `package.json` scripts, and nothing else: use the `nx` package alone. Plugins, generators and Nx Cloud are not part of the Stack.

## Layout

`apps/*` for what is deployed, `packages/*` for what is shared. Each package has its own `package.json` and `tsconfig.json` (`"extends": "../../tsconfig.base.json"`), and exposes TypeScript source directly: `"exports": { ".": "./src/index.ts" }`. Packages depend on each other with `workspace:*`; Nx reads the project graph from that.

Versions used by more than one package go in the workspace catalog (`workspaces.catalog` in `package.json` for Bun, `catalog` in `pnpm-workspace.yaml`), and packages refer to them with `catalog:`.

`typescript` goes in every package that has a `typecheck` script and `vitest` in every package with tests; the root has `typescript` too, along with `nx`, oxlint and oxfmt. The root has no `tsconfig.json`, `src/` or `start` script.

An empty repo gets one package in `packages/` with a function and its test, and any app imports that function, so that the graph has an edge to prove. Moving an existing single package into `apps/` moves application code, so it needs its own approval.

**Bun**: add this under `[install]` in `bunfig.toml` before the first install:

```toml
# Bun's default for workspaces fails with EEXIST on every install after the first (1.4.2, Windows).
linker = "hoisted"
```

## Files

Copy `files/nx.json` to the root. Add `.nx/` to `.gitignore`.

Each package has the scripts it needs among `env:check`, `typecheck`, `test` and `build`. At the root, those four become:

```
nx run-many -t <script> --output-style=static
```

`--output-style=static` prints task output; without it Nx prints only the path of a log file, and neither CI nor an agent sees the error. `lint` and `format` run once from the root over the whole repo.

**Env and the cache**: Nx does not hash gitignored files, so after a change in `.env.local` it would reuse an old test result. In each package whose tests read `ENV`, add this to `package.json`:

```json
"nx": { "targets": { "test": { "cache": false } } }
```

Packages without a `.env.schema` have no `env:check`, and their `test` is plain `vitest run`.

Leave the `nx` key out of the root `package.json`: it turns the root into a project, whose `typecheck` script would call itself.

## TypeScript 7

`nx` declares support for TypeScript 5 and 6 only, but running scripts works on 7, because each script calls `tsc` itself. Bun installs without complaint. pnpm needs this in `pnpm-workspace.yaml`:

```yaml
overrides:
  "nx>typescript:peer": "^5.9.0 || ^6.0.0 || ^7.0.0"
allowBuilds:
  nx: true
```

Skip the override once `versions.mjs nx typescript` shows a peer range that includes 7.

## Replacing Turborepo

If approved: turn each task in `turbo.json` into a `targetDefaults` entry (`env` becomes `{ "env": "NAME" }` in `inputs`; `outputs` need `{projectRoot}/` in front), then remove `turbo`, `turbo.json` and `.turbo`. A task that reads an environment variable must list it in `inputs`, or Nx reuses a result made with another value.
