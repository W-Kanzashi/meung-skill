---
name: orchestrate
description: T3 Code orchestration, covering delegation to child agents and the review gate. Use when `delegate_task` is available and you hold the user's conversation, before planning any task beyond a question, and again before reporting a change done. As a delegated child, ignore this skill and do the work yourself.
---

# Orchestrate

For the **orchestrator**: the agent that holds the user's conversation in a T3 Code session where `delegate_task` exists. Always start children with `delegate_task`; T3 Code's own instructions decide how to wait for them.

The user's words win over everything here ("don't use subagents", "skip the review", "use Gemini for the review").

Priorities, for the cases this skill leaves open: quality, then independence, then speed. Cost is a ceiling.

## Steps

1. **Plan.** Read the [project settings](#project-settings), then write the plan yourself. Done when every part has a [role](#roles).
2. **Decide what to delegate** with [When to delegate](#when-to-delegate), inside the [limits](#limits). Done when every part is assigned to a child or to you.
3. **Brief and start each child** without asking the user.
   - Before the first child of a request, record the base commit (`git rev-parse HEAD`) and any uncommitted changes already there. Review briefs scope the diff from that commit and name those changes, so the reviewer skips them.
   - Write the brief from [`BRIEF.md`](BRIEF.md) and take the target from [Routing](#routing).
   - Post one line per child: role, model, task.
4. **Integrate.** Read what each child returned, merge worktree branches, and resolve conflicts yourself. After each `research` or `review` child, run `git status` to confirm it edited nothing; edits no writing child accounts for are work off its brief ([Failures](#failures)).
5. **Verify.** Run every check that covers the change yourself (lint, typecheck, tests). A child's report that they pass is a claim; your own run is the evidence.
6. **Review.** Pass the [review gate](#review-gate) when the change is non-trivial. If you edit code to fix findings, re-run the checks that cover those edits.
7. **Clean up** with [Cleanup](#cleanup).
8. **Report** every item in [Report](#report).

Steps 1, 4, 5, 7 and 8 always stay with you.

## Project settings

Read `.agents/orchestrate.md`. If it does not exist, use the tables inline under `## Subagents` in `AGENTS.md`, `CLAUDE.md` or `CLAUDE.local.md`. They hold:

- **Targets**: each row is one target (`providerInstanceId` + `model` + `options`). A model with several rows has several targets, tried in table order.
- **Roles**: the first-choice and fallback model for each role.
- **Review chain**: the models that review, in the order to try them.

An empty cell in the roles table means no model for that slot. A role cell or review-chain entry naming a model absent from the targets table counts as an empty slot.

With no settings in any of these files, do every part yourself, report every non-trivial change as unreviewed, say why, and suggest `/setup-meung-skills`.

To write or repair settings by hand, follow the format in [`SETTINGS.md`](SETTINGS.md).

## When to delegate

- **Writing roles** (`implementation`, `design`, `test`, `general`): every part goes to a child, whatever its size.
- **Research**: goes to a child only when the plan depends on an answer that needs wide reading (more than a handful of files, or docs outside the repo). Narrower research stays with you, as does the reading you need to plan and to write a brief.
- **Yours**: answering questions, fixing review findings, committing.

Each part gets one child, in `isolation: "shared"`, and writing children run one after another. Read [`PARALLEL.md`](PARALLEL.md) before you go beyond that: splitting one role's work across several children, running writing children at once, or putting several children on the same task.

When a user-invoked skill starts its own subagents (such as `/code-review` or an implement-a-spec skill), read [`DELEGATING-SKILLS.md`](DELEGATING-SKILLS.md) before starting any of them.

**Children off**: only an explicit instruction about subagents ("don't use subagents", "do this alone") turns children off; a remark about size ("this is small") does not. Then do every part yourself and start no child of any role, the reviewer included. This lasts for the current request only (the work the user's latest message asks for), unless the user says it is for the whole thread; it then lasts until the user says to use children again.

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

Take the model from the roles table, or from the review chain for `review` (see the [review gate](#review-gate)). Pass the child's role as `role` to `delegate_task`, and the model's target row as `target`: `providerInstanceId`, `model` and `options`.

Always pass `options`, written as an object: `effort: "medium", fastMode: false` becomes `{"effort": "medium", "fastMode": false}`, and an empty cell becomes `{}`. Left out, the child inherits your own options, not the model default.

A target is **unavailable** when an `orchestrator_capabilities` search misses its model id under that provider, `delegate_task` rejects it, or its child stops on a provider error (quota, auth, outage). A model missing from an unscoped `orchestrator_capabilities` call may still be available: search for it.

When a target is unavailable, go to the model's next target (the same model, so not a fallback), then the role's fallback, then do the work yourself. Skip an empty slot the same way. `review` follows the review gate instead.

## Limits

- Three children running at once and six per request, all roles combined. Every child that started work counts, retries included; a child that stopped on a provider error does not. When the plan needs more, stop and ask the user, who can raise either limit.
- Children start no children.
- Only you push, open pull requests or touch GitHub. A `general` child drafts the text of specs and issues; you post them.

## Failures

A child fails when it ends without its deliverable or returns work off its brief. Read its diff, then give it one retry on the same target with a sharper brief. In `isolation: "shared"`, first revert broken edits, or keep useful partial work and tell the retry child which uncommitted files it may overwrite. After that, do the work yourself.

A provider error is not a failure of the child. It makes the target [unavailable](#routing): move on without a retry.

## Review gate

A change is **non-trivial** when it changes more than three files, or more than 100 changed lines, or touches a risky area at any size, namely auth, permissions, migrations, payments or deletion of data. Every non-trivial change gets a review before you report it done: one `review` child, or one per focus when you split the review.

A model's **family** is its maker's line of models (Claude, GPT, Gemini, GLM, DeepSeek, and so on), as the targets table labels it, whichever provider serves it. The **authors** are every model that wrote production code merged into the change, you included once you edit it (including for a re-check). Test files, generated files and formatter-only edits do not count towards authorship; when no production code changed, the models that wrote the changed files are the authors instead.

Pick the reviewer from the review chain:

1. The first available model whose family is outside every author's.
2. Otherwise, the first available model that differs from every author's model. Report a "same-family review".
3. Otherwise, none. Report the change as "unreviewed"; your own review does not stand in for it.

A non-trivial change is also "unreviewed" when the user told you to skip the review or [children are off](#when-to-delegate).

Fix the findings yourself. You may reject a finding you disagree with; report it with your reason. If your fixes are themselves non-trivial, you may run at most one re-check, as a fresh `delegate_task` inside the [limits](#limits).

## Cleanup

Clean up once the request is finished or abandoned, before the report. While you wait on the user mid-task, leave everything in place. Remove only what this request created; your own worktree and branch stay.

- `task_cancel` every child still running.
- Stop the dev servers, watchers and other background processes started for the request.
- Remove worktree children's worktrees and branches as [`PARALLEL.md`](PARALLEL.md#clean-up-worktrees) describes.

## Report

Cover each item that applies:

- Every child that ran: its model, marked when it is a fallback, and what it returned.
- What you verified yourself.
- The review status when it is "same-family review" or "unreviewed", and each rejected finding with your reason.
- Work you did yourself because a target was unavailable or a child failed.
- Each settings slot left empty because its model is absent from the targets table.
- Everything left in place: unmerged competing implementations, and the path and branch of each worktree you kept.

Here and in the line you post per child, name the provider when the model has several targets.
