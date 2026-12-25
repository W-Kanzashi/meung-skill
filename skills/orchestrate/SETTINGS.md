# Project settings format

`/setup-meung-skills` (or `/guest-repo`, in a repo the user does not own) writes two pieces: a short trigger that every agent in the repo loads, and the tables, which only the orchestrator reads.

## Trigger

In `AGENTS.md` (or `CLAUDE.md`, or `CLAUDE.local.md` in a guest repo):

```md
## Subagents

When `delegate_task` is available and you hold the user's conversation, you are the orchestrator: load the `orchestrate` skill and read `.agents/orchestrate.md` before planning any task beyond a question, and again before reporting a change done. In every other session, and always as a delegated child, do the work yourself and start subagents only when I ask.
```

## Tables

In `.agents/orchestrate.md`, shown for an example project, acme:

```md
# Orchestrate

Orchestration targets:

| Model             | Family | `providerInstanceId` | `model`               | `options`                 | Quota stop |
| ----------------- | ------ | -------------------- | --------------------- | ------------------------- | ---------- |
| Claude Opus 5.5   | Claude | `claudeAgent`        | `claude-opus-5-5`     | `effort: "medium"`        |            |
| Claude Opus 5.5   | Claude | `cursor`             | `claude-opus-5-5`     | `effort: "medium"`        |            |
| Claude Sonnet 5.5 | Claude | `claudeAgent`        | `claude-sonnet-5-5`   | `effort: "medium"`        |            |
| GPT 6 Luna        | GPT    | `codex`              | `gpt-6-luna`          | `reasoningEffort: "high"` |            |
| GLM 5.3           | GLM    | `opencode`           | `opencode-go/glm-5.3` | `variant: "high"`         | 100%       |

Orchestration roles:

| Role             | First choice      | Fallback          |
| ---------------- | ----------------- | ----------------- |
| `implementation` | GPT 6 Luna        | Claude Opus 5.5   |
| `design`         | Claude Opus 5.5   | GPT 6 Luna        |
| `test`           | GLM 5.3           | Claude Sonnet 5.5 |
| `research`       | Claude Sonnet 5.5 | GLM 5.3           |
| `general`        | Claude Sonnet 5.5 | GLM 5.3           |

Orchestration review chain: GLM 5.3, GPT 6 Luna, Claude Opus 5.5

Orchestration commits: allowed
```

- **Targets**: one row per target; a model served by several providers has several rows, in the order to try them. The `options` cell lists every option the target exposes, at the value to pass, as comma-separated `key: value` pairs (e.g. `effort: "medium", fastMode: false`), defaults written out, because an option left out is inherited from the orchestrator. Leave it empty when the model exposes no options. One provider and one family is a valid setup.
- **Quota stop** (optional column): the percentage used at which the target is skipped. Empty means 95%. Use 100% for light models (small, cheap ones such as Haiku or a Flash model), which still get useful work done on the last percent.
- **Roles**: each cell names a model from the targets table, or stays empty for no model.
- **Review chain**: models from the targets table, in the order to try them.
- **Commits** (optional line): `allowed` permits, in every request, the local commits, branches and merges that parallel writing needs; pushing is never included. Without the line, writing children run one after another unless the user allows commits in the request.
