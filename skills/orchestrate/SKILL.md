---
name: orchestrate
description: T3 Code orchestration rules — when to delegate to child agents, to which model, the review gate, limits and cleanup. Use when `delegate_task` is available and you hold the user's conversation, before planning any task beyond a question, and again before reporting a change done. As a delegated child, ignore this skill and do the work yourself.
---

# Orchestrate

For the **orchestrator**: the agent that holds the user's conversation in a T3 Code session where `delegate_task` exists. This skill decides when to delegate, to which model, and within what limits. Always start children with `delegate_task`; T3 Code's own instructions decide how to wait for them.

The user's words win over everything here ("don't use subagents", "skip the review", "use Gemini for the review").

Priorities, for the cases this skill leaves open: quality, then independence, then speed. Cost is a ceiling.

## Project settings

Read `.agents/orchestrate.md` before step 1 (fall back to an inline `## Subagents` section in `AGENTS.md`, `CLAUDE.md` or `CLAUDE.local.md` if `.agents/orchestrate.md` does not exist). `/setup-meung-skills` writes a short trigger into `AGENTS.md` (so delegated children only read two lines) and the tables into `.agents/orchestrate.md` (which only the orchestrator reads).

Trigger in `AGENTS.md` (or `CLAUDE.md`, or `CLAUDE.local.md` for a local-only setup):

```md
## Subagents

When `delegate_task` is available and you hold the user's conversation, you are the orchestrator: load the `orchestrate` skill and read `.agents/orchestrate.md` before planning any task beyond a question, and again before reporting a change done. In every other session, and always as a delegated child, do the work yourself and start subagents only when I ask.
```

Settings in `.agents/orchestrate.md`, shown for an example project, acme:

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

- **Targets**: each row is one target (`providerInstanceId` + `model` + `options`). A model with several rows has several targets, tried in table order; the second target is the same model, so it is not a fallback. The `options` cell lists every option the target exposes, at the value to pass, as comma-separated `key: value` pairs (e.g. `effort: "medium", fastMode: false`), defaults written out: an omitted `options` inherits the orchestrator's own options, not the model default. An empty cell means the model exposes no options: pass `{}`. A Claude-only setup, one provider, works the same way.
- **Roles**: each cell names a model from the targets table. An empty cell means no model for that slot.
- **Review chain**: models from the targets table, in the order to try them.

A role cell or review-chain entry naming a model absent from the targets table counts as an empty slot; mention it in the report.

When `.agents/orchestrate.md` (and any inline `## Subagents` tables) is missing, do every part yourself, say so in the report, report every non-trivial change as unreviewed, and suggest `/setup-meung-skills`.

## Steps

1. **Plan.** Understand the request and write the plan yourself. Give each part a [role](#roles).
2. **Decide what to delegate** with [When to delegate](#when-to-delegate), inside the [limits](#limits).
3. **Brief and start each child** with [`BRIEF.md`](BRIEF.md), the target from [Routing](#routing) and the checkout from [Isolation](#isolation). Before starting the first child of a request, record the base commit (`git rev-parse HEAD`); review briefs scope the diff from it, and name any uncommitted changes that were there before the request so the reviewer skips them. Start without asking the user. Post one line per child: role, model, task. Name the provider too when the model has several targets.
4. **Integrate.** Read what each child returned, merge worktree branches, and resolve conflicts yourself. After each `research` or `review` child, run `git status` to confirm it edited nothing; edits no writing child accounts for are work off its brief ([Failures](#failures)).
5. **Verify.** Run the checks that cover the change yourself (lint, typecheck, tests). A child's report that they pass is a claim; your own run is the evidence.
6. **Review.** Pass the [review gate](#review-gate) when the change is non-trivial. If you edit code to fix findings, re-run the checks that cover those edits.
7. **Clean up** with [Cleanup](#cleanup).
8. **Report.** List every child that ran, its model and what it returned. Name the provider when the model has several targets. Mark each fallback model. List rejected review findings with their reasons. State what you verified yourself. Say "same-family review" or "unreviewed" wherever the [review gate](#review-gate) calls for it. Name each settings slot left empty because its model is absent from the targets table. List each competing implementation you did not merge as unmerged, and everything cleanup left in place.

Steps 1, 4, 5, 7 and 8 always stay with you.

## When to delegate

Every writing part of the plan goes to a child, in its role; research does only when it needs wide reading:

- **Writing roles** (`implementation`, `design`, `test`, `general`): always, whatever the size.
- **Research**: only when the plan depends on an answer that needs wide reading (more than a handful of files, or docs outside the repo). Research needing only a handful of files stays with you, as does the reading you need to plan and to write a brief.

Answering questions, fixing review findings and committing stay with you.

**Several children per role**: any role may run several children at once when its work divides into independent parts: writing by parts touching no common file, research by sub-question (each one needing wide reading on its own), review by focus (correctness, security, standards). One child per part is the default; work that does not divide gets one child. Children on split parts all use the role's first choice, or its fallback when the first choice is unavailable ([Routing](#routing)); for `review`, the reviewer the [gate](#review-gate) picks. Name each child's part in its brief. Writing children at once also follow [Isolation](#isolation).

**Duplicates**: several children on the same undivided task (independent reviews of one diff, competing implementations) run only when the user or a [delegating skill](#skills-that-delegate) asks. Each duplicate takes a different model: the first choice, then the fallback (for `review`, successive review-chain models, cross-family ones first). Reuse a model only when those run out, and then give each child a different focus in its brief. Competing writers each use `isolation: "worktree"`, so they need the commit permission [Isolation](#isolation) requires; without it, ask the user to allow commits or to drop the duplicate. Competing writers never run in `isolation: "shared"`. You choose which implementation to merge, by the checks and the spec, and report the others as unmerged; [Cleanup](#cleanup) keeps their worktrees.

**Children off**: only an explicit instruction about subagents ("don't use subagents", "do this alone") turns children off; a remark about size ("this is small") does not. Then do every part yourself and start no child of any role, the reviewer included. This lasts for the current request only (the work the user's latest message asks for), unless the user says it is for the whole thread; it then lasts until the user says to use children again.

## Review gate

A change is **non-trivial** when it changes more than three files, or more than 100 changed lines, or touches a risky area at any size, namely auth, permissions, migrations, payments or deletion of data. Every non-trivial change gets a review before you report it done: one `review` child, or, when you split the review by focus ([When to delegate](#when-to-delegate)), one per focus. If your review fixes are themselves non-trivial, you may run at most one re-check as a fresh `delegate_task` (still inside the [cap](#limits)).

- A model's **family** is its maker's line of models (Claude, GPT, Gemini, GLM, DeepSeek, and so on), as the targets table labels it; the provider serving it does not change it. The **authors** are every model that wrote production code merged into the change, you included once you edit it (including for a re-check). A competing implementation that was not merged does not make its model an author. Test files, generated files and formatter-only edits do not count towards authorship; when no production code changed, the models that wrote the changed files count as authors instead.
- Pick the reviewer from the review chain: the first available model whose family is outside every author's.
- When no such model is available, take the first available model in the chain that differs from every author's model, and report a "same-family review".
- With several reviewers on different models (duplicates, or a delegating skill's reviewers), the gate passes cross-family when at least one reviewer is outside every author's family; otherwise report a "same-family review".
- When the chain yields neither, report the change as unreviewed. Your own review does not stand in for it.
- Fix the findings yourself. You may reject a finding you disagree with; report it with your reason.
- A review the user told you to skip is reported as unreviewed.
- While [children are off](#when-to-delegate) (for the current request, or the whole thread when the user said so), no review runs. Report every non-trivial change made then as unreviewed.

## Roles

| Role             | Deliverable                                     | Covers                                                                                                                                                                |
| ---------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `research`       | A report; edits nothing                         | Locating and tracing code, root cause of a bug, API facts from installed docs or the web, impact analysis, audits                                                     |
| `implementation` | Product code where behaviour is the deliverable | Loaders, actions, domain logic, schema and migrations, jobs, queue, email, PDF, storage, bug fixes with a known cause, refactors, and the unit tests for its own code |
| `review`         | Findings; edits nothing                         | Code review against repo standards and the spec, security review, re-checks                                                                                           |
| `design`         | UI code where the interface is the deliverable  | Screen layout, component-library composition, restyling, motion, responsive behaviour, accessibility and contrast, video                                             |
| `test`           | Tests and their results                         | End-to-end suites, a failing test that reproduces a bug, repairing drifted suites, running gates and browser checks                                                   |
| `general`        | Whatever fits no other role                     | Docs prose, drafts of specs and issues (you post them), dependency bumps, CI edits, mechanical renames                                                                |

Borderline cases:

- Bug with unknown cause: `research` first, then `implementation`.
- A screen that is mostly behaviour is `implementation`; mostly layout or motion is `design`.
- Architecture and planning stay with you. `design` means UI.
- UI copy goes with whoever builds the screen.

## Routing

Each role's first choice and fallback are in the roles table; `review` uses the review chain instead. Pass the child's role as `role` to `delegate_task`, and the model's target row as `target`: `providerInstanceId`, `model`, and `target.options` set to the row's `options` cell written as an object (`effort: "medium"` becomes `{"effort": "medium"}`; an empty cell becomes `{}`).

A target is **unavailable** when an `orchestrator_capabilities` search misses its model id under that provider, `delegate_task` rejects it, or its child stops on a provider error (quota, auth, outage). An omitted model in an unscoped `orchestrator_capabilities` call is not unavailable. Go to the model's next target, then the fallback, then do the work yourself, and say so in the report. An empty cell or chain entry is skipped the same way. Review is the exception: see the [review gate](#review-gate).

## Isolation

- `research`, `review` and a single writing child use `isolation: "shared"`. A reviewer needs it: a worktree leaves out uncommitted edits.
- Two or more writing children at once each use `isolation: "worktree"`, and run only when the user has allowed commits in this request; otherwise run the writing children one after another in `isolation: "shared"`. With commits allowed, commit your own work from this request first, since a worktree starts from your last commit, and merge their branches afterwards. When pre-existing uncommitted user changes are present, do not commit them silently: ask whether to commit them or run the writing children one after another in `isolation: "shared"` (for competing writers, ask whether to commit them or drop the duplicate).
- Find a worktree child's path and branch by calling `t3_worktree_list` with the child's thread id. Only when that tool is absent, run `git worktree list` before starting the first worktree child and again afterwards; the entries that appear belong to this request.

## Limits

- Three children running at once and six per request, all roles combined. Every child that started work counts, retries included; a child that stopped on a provider error does not. When the plan needs more, stop and ask the user. The user can raise either limit; a [delegating skill](#skills-that-delegate) raises the per-request one.
- Children start no children.
- Only you push, open pull requests or touch GitHub. A `general` child drafts the text of specs and issues; you post them.

## Failures

A child that ends without its deliverable counts as failed: read its diff before deciding.

A child that fails or returns work off its brief gets one retry on the same target with a sharper brief. In `isolation: "shared"`, inspect its diff first: revert broken edits before retrying, or keep useful partial work and explicitly tell the retry child which uncommitted files it may overwrite. After that, do the work yourself and say so in the report.

A provider error is not a failure of the child. It makes the target [unavailable](#routing): move on without a retry.

## Skills that delegate

A user-invoked skill that starts its own subagents (such as `/code-review` or an implement-a-spec skill) runs inside this skill: its subagents map onto the rules above.

- **Implementers** are `delegate_task` children, routed by [role](#roles) and counted towards the [limits](#limits). The skill's own request for children raises the six-per-request cap to one child per unit of work the skill defines (a ticket, a review pass), plus one review; retries still count, and three still run at once.
- **Merging** and every merger step stay with you.
- **`tdd` steps** go into the brief as test-first instructions: write the failing test, make it pass, refactor. Children on other providers cannot load Claude skills.
- **`/code-review` reviewers** are routed via the review chain and satisfy the [review gate](#review-gate) when at least one of them is outside every author's family. Otherwise run the gate's own reviewer as well, but only when the review chain has an available cross-family model; when it has none, report a "same-family review" and run no second reviewer, even where the gate alone would say unreviewed: a review took place.

## Cleanup

Clean up once the request is finished or abandoned, before the report. While you wait on the user mid-task, leave everything in place. Remove only what this request created; your own worktree and branch stay.

- **Children**: `task_cancel` every child still running.
- **Worktrees**: use each worktree child's path and branch as found in [Isolation](#isolation). Once a child's branch is merged, run `git worktree remove <path>`, then `git branch -d <branch>`, both without `--force`: they refuse when work would be lost. On a refusal, or for work you chose not to merge (such as a competing implementation), keep the worktree and list its path and branch in the report.
- **Processes**: stop the dev servers, watchers and other background processes started for the request.
