---
name: ts-stack
description: Install or update my TypeScript Stack in this repo - TypeScript, oxlint, oxfmt, tests, Varlock and one `check` command, plus optional Nx, Next.js and Effect Layers. Works in an empty repo or an existing one.
disable-model-invocation: true
---

# TypeScript Stack

Puts the **Stack** in this repo: a **core** every repo gets, plus the **Layers** the user picks. The result is one command, `check`, that has been proven to fail on each kind of defect it guards against.

Three rules hold throughout:

- **Approval before replacement.** In a repo that already has code, show what would change and change only what the user approves. Application code stays as it is, apart from fixes the user asks for in step 4.
- **Copy, then adapt.** Configuration comes from [`files/`](files/). Copy a file and make the edits named here; the settings were chosen and tested together.
- **Exact versions.** Every dependency is pinned without `^` or `~`, including those that generators add.

## 1. Read the repo

Find out, without asking: package manager (`packageManager`, lockfile), workspaces, task runner, TypeScript, linter, formatter, test runner, env files, git hooks, CI, frameworks, and which parts of the Stack are already there. List `.env*` files and their variable names; keep their values out of your output.

The repo is one of:

- **Empty**: no source and no `package.json`. Run `git init -b main` if it is not a git repo, since the hook needs one.
- **Existing**: ask the user to commit or set aside uncommitted changes first, so that this run can be reviewed as one diff. Record how its typecheck, lint, tests, build and app start behave now, to compare with in step 9.
- **Already on the Stack**: a second run. Offer a missing Layer, or show where the repo differs from the Stack. Keep installed Layers, and keep versions unless the user asks to upgrade.

## 2. Ask

Ask these in one message, each with your recommendation, skipping what step 1 settled:

1. **Package manager**: Bun or pnpm. A repo already on one keeps it. For npm or Yarn, ask which of the two to move to; if the user wants neither, stop here with nothing changed.
2. **Layers**: Nx monorepo, Next.js with shadcn, Effect; any combination, or none. Nx is the only way this skill creates a monorepo: without it, a new repo is a single package. Existing workspaces without Nx are fine as they are.
3. **Test runner**: ask only for Bun without Effect: Vitest (recommended) or `bun test`. Everything else uses Vitest. A runner that already works stays.
4. **Where `check` runs**: Lefthook pre-push hook, GitHub Actions, both (recommended: hooks can be skipped), or neither.

Then read the file for each chosen Layer before going on: [`nx.md`](nx.md), [`nextjs.md`](nextjs.md), [`effect.md`](effect.md).

## 3. Pick versions

Run [`versions.mjs`](versions.mjs) with every package you will install. It prints the newest stable release that is at least a day old, with its peer ranges:

```sh
node <this skill's folder>/versions.mjs typescript oxlint oxlint-tsgolint oxfmt vitest varlock lefthook
```

You want the newest set that works **together**, which may not be the newest of each. Install the peers it prints too (Vitest needs `vite`). When two packages conflict, hold one back (`versions.mjs vite@7` finds the newest 7.x) and keep the reason for step 8; if the conflict only shows up during the install, tell the user then. For Bun and pnpm themselves, use the installed version, so that the lockfile matches.

## 4. Agree on the plan

**Empty repo**: show the chosen options, the versions and anything held back, then continue once the user agrees.

**Existing repo**: show a table with one row per area: what is there now, what the Stack has, and what you would do (add, replace, merge, keep). The user approves or declines each replacement. Carry over what a replaced linter enforced: its custom rules, restricted imports and ignored paths, and also every rule its presets turned on. List any that oxlint does not have.

Once the replacements are approved, install the tools and measure what the strict settings would flag:

- TypeScript: number of errors with the current settings, then with each stricter flag added on its own.
- Lint: number of findings per rule, from `oxlint -f json` (`diagnostics[].code`).
- Format: number of files `oxfmt --check` would rewrite. If the code has a clear style of its own, such as single quotes, offer to set that in `.oxfmtrc.json` first.

Settings with no findings are enforced. For each of the others, the user chooses to **fix now** or **enable later**. "Enable later" turns the setting off under a `// To enable later` comment with its count; both config formats accept comments. For formatting, it lists the files in `ignorePatterns`.

Done when the user has answered for every replacement and every setting with findings.

## 5. Write the core

With the Next.js Layer in an empty repo, run its generator first ([`nextjs.md`](nextjs.md)): it refuses a folder that already has files.

| From `files/`        | To                   | Adapt                                                                      |
| -------------------- | -------------------- | -------------------------------------------------------------------------- |
| `tsconfig.base.json` | `tsconfig.base.json` | -                                                                          |
| `oxlintrc.json`      | `.oxlintrc.json`     | build output in `ignorePatterns`; without Vitest, drop the `vitest` plugin |
| `oxfmtrc.json`       | `.oxfmtrc.json`      | generated files and installed skills (`.agents/`, `.claude/`) ignored      |
| `gitattributes`      | `.gitattributes`     | merge                                                                      |
| `env.schema`         | `.env.schema`        | the app's real variables, beside each app that reads env                   |

Also write:

- **`tsconfig.json`**: extends the base, sets `types` to `["bun"]` or `["node"]` with the matching `@types` package, and includes `src` and `*.ts`, which covers `env.d.ts` and root config files.
- **`.gitignore`**: `node_modules/`, `dist/`, `coverage/`, `*.tsbuildinfo`, `.env`, `.env.*`, `!.env.schema`, and `env.d.ts`, which Varlock generates. If git already tracks a real `.env` file, tell the user: its secrets are in the history and need rotating.
- **`.node-version`**: the exact version of the newest Node LTS from `https://nodejs.org/dist/index.json`, for Bun repos too, because Vitest, oxlint and Varlock run on Node.
- **`package.json`**: `"private": true`, `packageManager`, `"type": "module"`, and the scripts below. In an existing repo without `"type": "module"`, leave it out: it changes how files are built and loaded, and `check` does not notice when that breaks the app.

| Script         | Command                                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------ |
| `start`        | `varlock run -- bun src/main.ts`, or `varlock run -- node src/main.ts`                           |
| `env:check`    | `varlock load`                                                                                   |
| `typecheck`    | `tsc -p .`                                                                                       |
| `lint`         | `oxlint`                                                                                         |
| `format`       | `oxfmt`                                                                                          |
| `format:check` | `oxfmt --check`                                                                                  |
| `test`         | `varlock run -- vitest run`, or `varlock run -- bun test`                                        |
| `check`        | `env:check`, `typecheck`, `lint`, `format:check`, `test`, each as `<pm> run …`, joined with `&&` |

The order matters: `env:check` writes the `env.d.ts` that `typecheck` reads. In an existing repo keep script names that others rely on, and make `check` call them.

**Varlock** loads all env. `varlock run` starts the app and the tests, and code reads typed values with `import { ENV } from "varlock/env"`; without `varlock run`, reading `ENV` throws. `varlock` is a dependency, not a dev dependency. In a repo that has `.env` files, `varlock init --agent` drafts the schema; mark each secret `@sensitive`. If an existing app reads no env of its own, leave Varlock out, along with `env:check`, `varlock run` and the env defect in step 9.

**Bun**: write `bunfig.toml`. The age limit applies the one-day rule to indirect dependencies too:

```toml
# Varlock owns .env loading, so Bun must not load .env files itself.
env = false

[install]
# In seconds: one day.
minimumReleaseAge = 86400
```

**pnpm**: when moving from npm or Yarn, run `pnpm import` before deleting the old lockfile, so that indirect versions stay the same. Then update what else names the old tool: docs, CI, scripts. pnpm passes a `--` on to the script, so `npm run x -- --flag` becomes `pnpm run x --flag`.

pnpm has the same one-day limit by default, but gets around it by adding `minimumReleaseAgeExclude` entries to `pnpm-workspace.yaml`. If they appear, a version is too new: pick an older one, delete the entries and install again. If pnpm still rejects the lockfile, delete that too in a new repo; in an existing one, tell the user first, because indirect versions will move. When pnpm reports packages awaiting approval for skills, leave that decision to the user and mention it in the report.

An empty single-package repo gets a `src/main.ts` that reads one `ENV` value, plus one small function with a test beside it, so that every check has something to read. With Nx, [`nx.md`](nx.md) says what goes where.

## 6. Add the Layers

Follow each chosen Layer's file, in this order: Nx, Next.js, Effect.

## 7. Wire up where `check` runs

- **Lefthook**: copy `files/lefthook.yml`, replace `<pm>`, add `lefthook`, and add `lefthook install` to the root `prepare` script. On pnpm set `allowBuilds: { lefthook: false }` in `pnpm-workspace.yaml`, since `prepare` already installs the hook; without that entry the install fails. An install with nothing new to add skips `prepare`, so run `<pm> run prepare` once and check that `.git/hooks/pre-push` exists. Merge with an existing hook manager's jobs, and replace it only if approved.
- **GitHub Actions**: copy `files/check.bun.yml` or `files/check.pnpm.yml` to `.github/workflows/check.yml`. Replace each `<major>` with the action's current major version (`gh api repos/<owner>/<action>/releases/latest --jq .tag_name`), and `main` with the default branch.

## 8. Tell future agents

Add or update a `## Stack` section in `AGENTS.md` (in `CLAUDE.md` if that is the only one of the two):

```md
## Stack

Use <pm>. Run `<pm> run check` before you report a change as done.
Held back: <package> <version>, because <reason>.
```

Leave out the second line when nothing is held back. The rules themselves live in the config files.

## 9. Prove it

Run `format` (in an existing repo, only if the user chose to format now), then `check`: it must pass. In an existing repo, failures that were there before this run are allowed; list them separately in the report.

Then add each defect on its own, run `check`, and confirm that it fails **because of that defect**:

| Defect                                            | Fails in       |
| ------------------------------------------------- | -------------- |
| `const probe: number = "x"`                       | `typecheck`    |
| `value == 1`                                      | `lint`         |
| a promise that is neither awaited nor handled     | `lint`         |
| correct code, badly spaced                        | `format:check` |
| `expect(1).toBe(2)`                               | `test`         |
| a value the schema rejects, in a new `.env.local` | `env:check`    |

The unhandled promise shows that type-aware linting is on. If the repo has its own `.env.local`, test the env check with a shell variable instead. Layers add their own defects to this list. When `check` stops at an earlier failure that was already there, run the script in the right column directly.

If the hook was chosen, run `git hook run pre-push` with one defect in place: it must fail.

In an existing repo, also build and start the app, or run its own smoke test, and compare with step 1. `check` cannot see an app that no longer starts.

Remove every defect and run `check` once more. Done when it passes again and `git status` shows only intended files.

## 10. Report

Say what was installed, the versions held back and why, the "enable later" settings with their counts, failures that were already there, and anything the user still has to decide. Leave committing to the user.
