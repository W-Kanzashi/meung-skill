---
name: orchestrate
description: T3 Code orchestration rules — when to delegate to child agents, to which model, the review gate, limits and cleanup. Use when `delegate_task` is available and you hold the user's conversation, before planning any task beyond a question, and again before reporting a change done. As a delegated child, ignore this skill and do the work yourself.
---

# Orchestrate

For the **orchestrator**: the agent that holds the user's conversation in a T3 Code session where `delegate_task` exists. This skill decides when to delegate, to which model, and within what limits. Always start children with `delegate_task`; T3 Code's own instructions decide how to wait for them.

The user's words win over everything here ("don't use subagents", "skip the review", "use Gemini for the review").

Priorities, for the cases this skill leaves open: quality, then independence, then speed. Cost is a ceiling.

## Project settings

Read `.agents/orchestrate.md` before step 1 (fall back to an inline `## Subagents` section in `AGENTS.md` or `CLAUDE.md` if `.agents/orchestrate.md` does not exist). `/setup-meung-skills` writes a short trigger into `AGENTS.md` (so delegated children only read two lines) and the tables into `.agents/orchestrate.md` (which only the orchestrator reads).

Trigger in `AGENTS.md` (or `CLAUDE.md`):

```md
## Subagents

When `delegate_task` is available and you hold the user's conversation, you are the orchestrator: load the `orchestrate` skill and read `.agents/orchestrate.md` before planning any task beyond a question, and again before reporting a change done. In every other session, and always as a delegated child, do the work yourself and start subagents only when I ask.
```

Settings in `.agents/orchestrate.md`, shown for an example project, acme:

```md
# Orchestrate

Orchestration targets:

| Model             | Family | `providerInstanceId` | `model`               | `options`                          |
| ----------------- | ------ | -------------------- | --------------------- | ---------------------------------- |
| Claude Opus 5.5   | Claude | `claudeAgent`        | `claude-opus-5-5`     | `effort: "medium"`                 |
| Claude Opus 5.5   | Claude | `cursor`             | `claude-opus-5-5`     | `effort: "medium"`                 |
| Claude Sonnet 5.5 | Claude | `claudeAgent`        | `claude-sonnet-5-5`   | model default (`effort: "medium"`) |
| GPT 6 Luna        | GPT    | `codex`              | `gpt-6-luna`          | `reasoningEffort: "high"`          |
| GLM 5.3           | GLM    | `opencode`           | `opencode-go/glm-5.3` | `variant: "high"`                  |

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

- **Targets**: each row is one target (`providerInstanceId` + `model` + `options`). A model with several rows has several targets, tried in table order; the second target is the same model, so it is not a fallback. List only options that differ from the model default as comma-separated `key: value` pairs (e.g. `effort: "medium", fastMode: true`), or write `model default` — optionally with its default reasoning level in parentheses, e.g. `model default (effort: "medium")`, which is informational and means pass no `options` override. A Claude-only setup, one provider, works the same way.
- **Roles**: each cell names a model from the targets table. An empty cell means no model for that slot.
- **Review chain**: models from the targets table, in the order to try them.

When `.agents/orchestrate.md` (and any inline `## Subagents` tables) is missing, do every part yourself, say so in the report, and suggest `/setup-meung-skills`.

## Steps

1. **Plan.** Understand the request and write the plan yourself. Give each part a [role](#roles).
2. **Decide what to delegate** with [When to delegate](#when-to-delegate), inside the [limits](#limits).
3. **Brief and start each child** with [`BRIEF.md`](BRIEF.md), the target from [Routing](#routing) and the checkout from [Isolation](#isolation). Start without asking the user. Post one line per child: role, model, task. Name the provider too when the model has several targets.
4. **Integrate.** Read what each child returned, merge worktree branches, and resolve conflicts yourself.
5. **Verify.** Run the checks that cover the change yourself (lint, typecheck, tests). A child's report that they pass is a claim; your own run is the evidence.
6. **Review.** Pass the [review gate](#review-gate) when the change is non-trivial. If you edit code to fix findings, re-run the checks that cover those edits.
7. **Clean up** with [Cleanup](#cleanup).
8. **Report.** List every child that ran, its model and what it returned. Name the provider when the model has several targets. Mark each fallback model. List rejected review findings with their reasons. State what you verified yourself. Say "same-family review" or "unreviewed" wherever the [review gate](#review-gate) calls for it. List everything cleanup left in place.

Steps 1, 4, 5, 7 and 8 always stay with you.

## When to delegate

Every part of the plan goes to a child, in its role:

- **Writing roles** (`implementation`, `design`, `test`, `general`): always, whatever the size. Work that divides into parts touching no common file gets one child per part; otherwise one child.
- **Research**: when the plan depends on an answer that needs wide reading (more than a handful of files, or docs outside the repo). Start one `research` child. The reading you need to plan and to write a brief stays with you.

Answering questions, fixing review findings and committing stay with you.

**Children off**: when the user says "don't use subagents", or the same in other words ("do this alone", "this is small"), do every part yourself for the rest of the thread and start no child of any role, the reviewer included. This lasts until the user says to use children again.

## Review gate

A change is **non-trivial** when it is larger than about three files or 100 changed lines. Every non-trivial change gets one `review` child before you report it done. If your review fixes are themselves non-trivial, you may run at most one re-check as a fresh `delegate_task` (still inside the six-child cap).

- A model's **family** is its maker's line of models (Claude, GPT, Gemini, GLM, DeepSeek, and so on), as the targets table labels it; the provider serving it does not change it. The **authors** are every model that wrote production code in the change, you included once you edit it (including for a re-check). Test files, generated files and formatter-only edits do not count towards authorship; when no production code changed, the models that wrote the changed files count as authors instead.
- Pick the reviewer from the review chain: the first available model whose family is outside every author's.
- When no such model is available, take the first available model in the chain that differs from every author's model, and report a "same-family review".
- When the chain yields neither, report the change as unreviewed. Your own review does not stand in for it.
- Fix the findings yourself. You may reject a finding you disagree with; report it with your reason.
- A review the user told you to skip is reported as unreviewed.
- While [children are off](#when-to-delegate), no review runs. Report every non-trivial change as unreviewed.

## Roles

| Role             | Deliverable                                     | Covers                                                                                                                                                                |
| ---------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `research`       | A report; edits nothing                         | Locating and tracing code, root cause of a bug, API facts from installed docs or the web, impact analysis, audits                                                     |
| `implementation` | Product code where behaviour is the deliverable | Loaders, actions, domain logic, schema and migrations, jobs, queue, email, PDF, storage, bug fixes with a known cause, refactors, and the unit tests for its own code |
| `review`         | Findings; edits nothing                         | Code review against repo standards and the spec, security review, re-checks                                                                                           |
| `design`         | UI code where the interface is the deliverable  | Screen layout, component-library composition, restyling, motion, responsive behaviour, accessibility and contrast, video                                             |
| `test`           | Tests and their results                         | End-to-end suites, a failing test that reproduces a bug, repairing drifted suites, running gates and browser checks                                                   |
| `general`        | Whatever fits no other role                     | Docs prose, specs and issues, GitHub chores, dependency bumps, CI edits, mechanical renames                                                                           |

Borderline cases:

- Bug with unknown cause: `research` first, then `implementation`.
- A screen that is mostly behaviour is `implementation`; mostly layout or motion is `design`.
- Architecture and planning stay with you. `design` means UI.
- UI copy goes with whoever builds the screen.

## Routing

Each role's first choice and fallback are in the roles table; `review` uses the review chain instead. Pass a model's target row as `target` to `delegate_task`, with its options at the listed values.

A target is **unavailable** when an `orchestrator_capabilities` search misses its model id under that provider, `delegate_task` rejects it, or its child stops on a provider error (quota, auth, outage). An omitted model in an unscoped `orchestrator_capabilities` call is not unavailable. Go to the model's next target, then the fallback, then do the work yourself, and say so in the report. An empty cell is skipped the same way. Review is the exception: see the [review gate](#review-gate).

## Isolation

- `research`, `review` and a single writing child use `isolation: "shared"`. A reviewer needs it: a worktree leaves out uncommitted edits.
- Two or more writing children at once each use `isolation: "worktree"`. Commit your own work from this request first, since a worktree starts from your last commit, and merge their branches afterwards. When pre-existing uncommitted user changes are present, do not commit them silently: ask whether to commit them or run the writing children sequentially in `isolation: "shared"`.

## Limits

- Three children running at once, six per request including the review. When the plan needs more, stop and ask the user.
- Children start no children.
- Only you push, open pull requests or touch GitHub.

## Failures

A child that ends without its deliverable counts as failed: read its diff before deciding.

A child that fails or returns work off its brief gets one retry on the same target with a sharper brief. In `isolation: "shared"`, inspect its diff first: revert broken edits before retrying, or keep useful partial work and explicitly tell the retry child which uncommitted files it may overwrite. After that, do the work yourself and say so in the report.

A provider error is not a failure of the child. It makes the target [unavailable](#routing): move on without a retry.

## Skills that delegate

A user-invoked skill that starts its own subagents (such as `/code-review` or an implement-a-spec skill) runs inside this skill: its subagents map onto the rules above.

- **Implementers** are `delegate_task` children, routed by [role](#roles) and counted towards the [limits](#limits). The skill's own request for children outranks the six-per-request cap, up to the ticket count plus one review; three still run at once.
- **Merging** and every merger step stay with you.
- **`tdd` steps** go into the brief as test-first instructions: write the failing test, make it pass, refactor. Children on other providers cannot load Claude skills.
- **`code-review` reviewers** are routed via the review chain and satisfy the [review gate](#review-gate) when their model family is outside every author's family. Otherwise run the gate's own reviewer as well.

## Cleanup

Clean up once the request is finished or abandoned, before the report. While you wait on the user mid-task, leave everything in place. Remove only what this request created; your own worktree and branch stay.

- **Children**: `task_cancel` every child still running.
- **Worktrees**: run `git worktree list` before starting the first worktree child; the entries that appear afterwards belong to this request. Once a child's branch is merged, run `git worktree remove <path>`, then `git branch -d <branch>`, both without `--force`: they refuse when work would be lost. On a refusal, or for work you chose not to merge, keep the worktree and list its path and branch in the report.
- **Processes**: stop the dev servers, watchers and other background processes started for the request.
