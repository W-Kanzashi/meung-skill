# Testing Skills

`pnpm run check` covers what a script can see: formatting, lint, links and frontmatter. Whether the instructions work only shows when an agent that did not write them follows them. The author fills gaps from memory without noticing.

## Try it with a fresh agent

Do this for a new skill, and for a change to what a skill tells the agent to do. A typo or rewording does not need it.

1. **Make a throwaway repo** outside this one. Pick the case the change affects: an empty folder, or a copy of a real repo the skill should handle. Never use the real repo, and remove the copy's git remote.
2. **Start an agent with a clean context.** Give it the path to the skill and the answers a user would give to its questions, and tell it not to touch anything outside the throwaway repo. Leave out what you expect to go wrong and how you would do it.
3. **Ask it to report** every place where the instructions were wrong, missing, ambiguous or out of order, with what it did instead, and the output of the skill's own proof.
4. **Check the result yourself** in the throwaway repo. The report says what the agent believes happened.
5. **Fix the skill's text, then try again** with another fresh agent when a fix changes what the agent does. Stop when a run turns up nothing that changes the outcome.

Say in the pull request which cases you tried, and which you did not.

## `ts-stack`

- `node scripts/try-stack.mjs <bun|pnpm> <new folder>` builds the core from scratch with today's versions and proves it, in about a minute. It needs no agent, so it tests the configuration, not the instructions.
- `.github/workflows/ts-stack.yml` runs it on Linux every Monday, and on pull requests that touch the skill.
- Neither covers the Layers or an existing repo: those need an agent.
