# Skills that delegate

A user-invoked skill that starts its own subagents runs inside the [orchestrate](SKILL.md) skill. Its subagents map onto those rules:

- **Implementers** are `delegate_task` children, routed by [role](SKILL.md#roles). Several at once follow [`PARALLEL.md`](PARALLEL.md).
- **[Limits](SKILL.md#limits)**: the per-request cap becomes one child and one review per unit of work the skill defines (a ticket), and never less than twelve. Retries still count, and three still run at once.
- **The skill's own final review** comes on top of that cap and serves as the review of the merged result.
- **Merging** and every merger step stay with you.
- **`tdd` steps** go into the brief as test-first instructions: write the failing test, make it pass, refactor. Children on other providers cannot load Claude skills.
- **`/code-review` reviewers** are routed via the review chain and satisfy the [review gate](SKILL.md#review-gate) when at least one of them is outside every author's family. Otherwise:
  - When the review chain has an available cross-family model, run the gate's own reviewer as well.
  - When it has none, report a "same-family review" and run no second reviewer, even where the gate alone would say "unreviewed": a review took place.
