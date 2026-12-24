# Skills that delegate

A user-invoked skill that starts its own subagents runs inside the [orchestrate](SKILL.md) skill. Its subagents map onto those rules:

- **Implementers** are `delegate_task` children, routed by [role](SKILL.md#roles) and counted towards the [limits](SKILL.md#limits). The skill's own request for children raises the six-per-request cap to one child per unit of work the skill defines (a ticket, a review pass), plus one review; retries still count, and three still run at once. Several at once follow [`PARALLEL.md`](PARALLEL.md).
- **Merging** and every merger step stay with you.
- **`tdd` steps** go into the brief as test-first instructions: write the failing test, make it pass, refactor. Children on other providers cannot load Claude skills.
- **`/code-review` reviewers** are routed via the review chain and satisfy the [review gate](SKILL.md#review-gate) when at least one of them is outside every author's family. Otherwise:
  - When the review chain has an available cross-family model, run the gate's own reviewer as well.
  - When it has none, report a "same-family review" and run no second reviewer, even where the gate alone would say "unreviewed": a review took place.
