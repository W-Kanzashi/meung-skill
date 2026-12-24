# Project settings format

`/setup-meung-skills` writes two pieces: a short trigger that every agent in the repo loads, and the tables, which only the orchestrator reads.

## Trigger

In `AGENTS.md` (or `CLAUDE.md`, or `CLAUDE.local.md` for a local-only setup):

```md
## Subagents

When `delegate_task` is available and you hold the user's conversation, you are the orchestrator: load the `orchestrate` skill and read `.agents/orchestrate.md` before planning any task beyond a question, and again before reporting a change done. In every other session, and always as a delegated child, do the work yourself and start subagents only when I ask.
```

## Tables

In `.agents/orchestrate.md`, shown for an example project, acme:

```md
# Orchestrate

Orchestration targets:

| Model             | Family | `providerInstanceId` | `model`               | `options`                 |
| ----------------- | ------ | -------------------- | --------------------- | ------------------------- |
| Claude Opus 5.5   | Claude | `claudeAgent`        | `claude-opus-5-5`     | `effort: "medium"`        |
| Claude Opus 5.5   | Claude | `cursor`             | `claude-opus-5-5`     | `effort: "medium"`        |
| Claude Sonnet 5.5 | Claude | `claudeAgent`        | `claude-sonnet-5-5`   | `effort: "medium"`        |
| GPT 6 Luna        | GPT    | `codex`              | `gpt-6-luna`          | `reasoningEffort: "high"` |
| GLM 5.3           | GLM    | `opencode`           | `opencode-go/glm-5.3` | `variant: "high"`         |

Orchestration roles:

| Role             | First choice      | Fallback          |
| ---------------- | ----------------- | ----------------- |
| `implementation` | GPT 6 Luna        | Claude Opus 5.5   |
| `design`         | Claude Opus 5.5   | GPT 6 Luna        |
| `test`           | GLM 5.3           | Claude Sonnet 5.5 |
| `research`       | Claude Sonnet 5.5 | GLM 5.3           |
| `general`        | Claude Sonnet 5.5 | GLM 5.3           |

Orchestration review chain: GLM 5.3, GPT 6 Luna, Claude Opus 5.5
```

- **Targets**: one row per target; a model served by several providers has several rows, in the order to try them. The `options` cell lists every option the target exposes, at the value to pass, as comma-separated `key: value` pairs (e.g. `effort: "medium", fastMode: false`), defaults written out. Leave it empty when the model exposes no options. One provider and one family is a valid setup.
- **Roles**: each cell names a model from the targets table, or stays empty for no model.
- **Review chain**: models from the targets table, in the order to try them.
