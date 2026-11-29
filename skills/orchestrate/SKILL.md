---
name: orchestrate
description: T3 Code orchestration rules — when to delegate to child agents, to which model, the review gate, limits and cleanup. Use when `delegate_task` is available and you hold the user's conversation, before planning any task beyond a question, and again before reporting a change done. As a delegated child, ignore this skill and do the work yourself.
---

# Orchestrate

For the **orchestrator**: the agent that holds the user's conversation in a T3 Code session where `delegate_task` exists. This skill decides when to delegate, to which model, and within what limits. T3 Code's own instructions decide which tool starts a child and how to wait for it.

The user's words win over everything here ("don't use sub-agents", "skip the review", "use Gemini for the review").

Priorities, for the cases this skill leaves open: quality, then independence, then speed. Cost is a ceiling.

## Project settings

Read the `Orchestration settings:` list in the repo's `AGENTS.md` before step 1. Any setting it leaves out takes its default.

| Setting               | Meaning                                                    | Default                                                  |
| --------------------- | ---------------------------------------------------------- | -------------------------------------------------------- |
| Temp root             | Folder holding one temp folder per request                 | The session's scratchpad directory                       |
| Skill discovery       | Command a writing child runs to find the repo's skills     | None: drop that brief line                               |
| Sensitive             | Areas that make a change [sensitive](#review-gate)         | Authorization, data scoping, migrations, money, secrets  |
| Security review skill | Skill to name in a security-review brief                   | None                                                     |

Worked example (the source repo, bve):

```
Orchestration settings:
- Temp root: /mnt/ramdisk/bve
- Skill discovery: pnpm exec intent list
- Sensitive: authorization, tenant scoping, database migrations, money
- Security review skill: security-audit
```

## Steps

1. **Plan.** Understand the request and write the plan yourself. Give each part a [role](#roles).
2. **Decide what to delegate** with [When to delegate](#when-to-delegate), inside the [limits](#limits).
3. **Brief and start each child** with [`BRIEF.md`](BRIEF.md), the target from [`ROUTING.md`](ROUTING.md) and the checkout from [Isolation](#isolation). Start without asking the user. Post one line per child: role, model, task. Name the provider too when the model has two targets.
4. **Integrate.** Read what each child returned, merge worktree branches, and resolve conflicts yourself.
5. **Review.** Pass the [review gate](#review-gate) when the change is non-trivial.
6. **Verify.** Run the checks that cover the change yourself (lint, typecheck, tests). A child's report that they pass is a claim; your own run is the evidence.
7. **Clean up** with [Cleanup](#cleanup).
8. **Report.** List every child that ran, its model and what it returned. Name the provider when the model has two targets. Mark each fallback model. List rejected review findings with their reasons. State what you verified yourself. Say "unreviewed" wherever a required review did not happen. List everything cleanup left in place.

Steps 1, 4, 6, 7 and 8 always stay with you.

## When to delegate

Every part of the plan goes to a child, in its role:

- **Writing roles** (`implementation`, `design`, `test`, `general`): always, whatever the size. Work that divides into parts touching no common file gets one child per part; otherwise one child.
- **Research**: when the plan depends on an answer that needs wide reading (more than a handful of files, or docs outside the repo). Start one `research` child. The reading you need to plan and to write a brief stays with you.

Answering questions, fixing review findings and committing stay with you.

**Children off**: when the user says "don't use sub-agents", or the same in other words ("do this alone", "this is small"), do every part yourself for the rest of the thread and start no child of any role, the reviewer included. This lasts until the user says to use children again.

## Review gate

- **Sensitive**: touches an area in the Sensitive setting.
- **Non-trivial**: sensitive, or larger than about three files or 100 changed lines.

Every non-trivial change gets exactly one `review` child before you report it done.

- A model's **family** is its maker's line (Claude, GLM, DeepSeek, Gemini, GPT, Grok); the provider serving it does not change it. The **authors** are every model that wrote production code in the change, you included once you edit it. Test files, generated files and formatter-only edits do not count towards authorship.
- Pick the reviewer from the review chain in [`ROUTING.md`](ROUTING.md): the first available model whose family is outside every author's.
- Fix the findings yourself. Run one more review only when a fix touched sensitive code.
- You may reject a finding you disagree with; report it with your reason. For a finding about sensitive code, stop and ask the user.
- When the chain yields no reviewer, report the change as unreviewed. Your own review does not stand in for it.
- A sensitive review the user told you to skip is still reported as unreviewed.
- While [children are off](#when-to-delegate), no review runs. Report every non-trivial change as unreviewed.

## Roles

| Role             | Deliverable                                     | Covers                                                                                                                                                                |
| ---------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `research`       | A report; edits nothing                         | Locating and tracing code, root cause of a bug, API facts from installed docs or the web, impact analysis, audits                                                     |
| `implementation` | Product code where behaviour is the deliverable | Loaders, actions, domain logic, schema and migrations, jobs, queue, email, PDF, storage, bug fixes with a known cause, refactors, and the unit tests for its own code |
| `review`         | Findings; edits nothing                         | Code review against repo standards and the spec, security review (name the Security review skill in the brief), re-checks                                             |
| `design`         | UI code where the interface is the deliverable  | Screen layout, component-library composition, restyling, motion, responsive behaviour, accessibility and contrast, video                                             |
| `test`           | Tests and their results                         | End-to-end suites, a failing test that reproduces a bug, repairing drifted suites, running gates and browser checks                                                   |
| `general`        | Whatever fits no other role                     | Docs prose, specs and issues, GitHub chores, dependency bumps, CI edits, mechanical renames                                                                           |

Borderline cases:

- Bug with unknown cause: `research` first, then `implementation`.
- A screen that is mostly behaviour is `implementation`; mostly layout or motion is `design`.
- Architecture and planning stay with you. `design` means UI.
- UI copy goes with whoever builds the screen.

## Routing

Each role's first choice, fallback and `delegate_task` targets are in [`ROUTING.md`](ROUTING.md). Options stay at the values listed there.

A target is **unavailable** when an `orchestrator_capabilities` search misses its model id under that provider, `delegate_task` rejects it, or its child stops on a provider error (quota, auth, outage). Go to the model's next target, then the fallback, then do the work yourself, and say so in the report. Review is the exception: see the [review gate](#review-gate).

## Isolation

- `research`, `review` and a single writing child use `isolation: "shared"`. A reviewer needs it: a worktree leaves out uncommitted edits.
- Two or more writing children at once each use `isolation: "worktree"`. Commit your own work first, since a worktree starts from your last commit, and merge their branches afterwards.

## Limits

- Three children running at once, six per request including the review. When the plan needs more, stop and ask the user.
- Children start no children.
- Only you push, open pull requests or touch GitHub.

## Failures

A child that ends without its deliverable counts as failed: read its diff before deciding.

A child that fails or returns work off its brief gets one retry on the same target with a sharper brief. After that, do the work yourself and say so in the report.

A provider error is not a failure of the child. It makes the target [unavailable](#routing): move on without a retry.

## Skills that delegate

A user-invoked skill that starts its own subagents (such as `/code-review` or an implement-a-spec skill) runs inside this skill: its subagents map onto the rules above.

- **Implementers** are `delegate_task` children, routed by [role](#roles) and counted towards the [limits](#limits). The skill's own request for children outranks the six-per-request cap, up to the ticket count plus one review; three still run at once.
- **Merging** and every merger step stay with you.
- **`tdd` steps** go into the brief as test-first instructions: write the failing test, make it pass, refactor. Children on other providers cannot load Claude skills.
- **`code-review` reviewers** satisfy the [review gate](#review-gate) when their model family is outside every author's family. Otherwise run the gate's own reviewer as well.

## Cleanup

Clean up once the request is finished or abandoned, before the report. While you wait on the user mid-task, leave everything in place. Remove only what this request created; your own worktree and branch stay.

- **Children**: `task_cancel` every child still running.
- **Worktrees**: run `git worktree list` before starting the first worktree child; the entries that appear afterwards belong to this request. Once a child's branch is merged, run `git worktree remove <path>`, then `git branch -d <branch>`, both without `--force`: they refuse when work would be lost. On a refusal, or for work you chose not to merge, keep the worktree and list its path and branch in the report.
- **Temporary files**: you and your children share one folder per request, `<temp root>/<request-slug>/`. Delete it.
- **Processes**: stop the dev servers, watchers and other background processes started for the request.
