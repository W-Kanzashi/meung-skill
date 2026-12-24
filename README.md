<img src="assets/icon.svg" width="64" height="64" alt="">

# meung-skill

Agent skills distilled from real repos' agent instructions. See [GLOSSARY.md](GLOSSARY.md) for the package's terms.

## Skills

| Skill                                                      | What it does                                                                                                                                     | Source repo                                                                 |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| [`orchestrate`](skills/orchestrate/SKILL.md)               | T3 Code only: when to delegate to child agents, to which model, review gate, limits and cleanup                                                  | bve (`dev`): `AGENTS.md` Subagents section + `docs/agents/orchestration.md` |
| [`setup-meung-skills`](skills/setup-meung-skills/SKILL.md) | Writes a repo's Project settings for the other skills: a short trigger in `AGENTS.md` / `CLAUDE.md` (or local-only `CLAUDE.local.md`) plus `.agents/orchestrate.md` (user-invoked) | —                                                                           |
| [`ts-stack`](skills/ts-stack/SKILL.md)                     | Installs a TypeScript Stack in an empty or existing repo: TypeScript, oxlint, oxfmt, tests, Varlock and one `check` command, with optional Nx, Next.js and Effect Layers (user-invoked) | jdownloader (`main`), with Effect settings from images-download |

## Install

With the [`skills`](https://github.com/vercel-labs/skills) CLI:

```sh
npx skills add W-Kanzashi/meung-skill
```

Or copy a folder from `skills/` into the repo's `.agents/skills/` (or `.claude/skills/`).

Fix a skill here, not in the installed copy: `npx skills update` overwrites installed files.

## Setup

After installing, run `/setup-meung-skills` in the adopting repo, inside T3 Code. It lists the providers and models T3 Code can delegate to, asks which to use for each role and for review, asks whether children may commit locally so they can work in parallel, writes a short `## Subagents` trigger into `AGENTS.md` (and/or `CLAUDE.md`), and writes the tables into `.agents/orchestrate.md`. Choose **local** to keep them off the repo: the trigger goes into `CLAUDE.local.md` (Claude Code only) and both files are listed in `.git/info/exclude`. Run it again to change the choices.

## TypeScript Stack

Run `/ts-stack` in the repo to set up. It asks for the package manager (Bun or pnpm), the Layers and where `check` should run. In a repo that already has code, it shows what it would replace and changes only what you approve. Run it again to add a Layer.
