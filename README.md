<img src="assets/icon.svg" width="64" height="64" alt="">

# meung-skill

Agent skills distilled from real repos' agent instructions. See [GLOSSARY.md](GLOSSARY.md) for the package's terms.

## Skills

| Skill                                         | What it does                                                                                     | Source repo                                                             |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| [`orchestrate`](skills/orchestrate/SKILL.md)  | T3 Code only: when to delegate to child agents, to which model, review gate, limits and cleanup | bve (`dev`): `AGENTS.md` Subagents section + `docs/agents/orchestration.md` |

## Install

With the [`skills`](https://github.com/vercel-labs/skills) CLI:

```sh
npx skills add W-Kanzashi/meung-skill
```

Or copy a folder from `skills/` into the repo's `.agents/skills/` (or `.claude/skills/`).

Fix a skill here, not in the installed copy: `npx skills update` overwrites installed files.

## Setup per skill

### orchestrate

Paste into the adopting repo's `AGENTS.md`, then fill or drop each setting (a dropped setting takes the default listed in [`SKILL.md`](skills/orchestrate/SKILL.md#project-settings)):

```md
## Subagents

When `delegate_task` is available and you hold the user's conversation, you are the orchestrator: load the `orchestrate` skill before planning any task beyond a question, and again before reporting a change done. In every other session, and always as a delegated child, do the work yourself and start subagents only when I ask.

Orchestration settings:
- Temp root: /mnt/ramdisk/<repo>
- Skill discovery: pnpm exec intent list
- Sensitive: authorization, tenant scoping, database migrations, money
- Security review skill: security-audit
```

Model routing lives in [`skills/orchestrate/ROUTING.md`](skills/orchestrate/ROUTING.md) and describes this package owner's providers.
