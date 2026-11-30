---
name: setup-meung-skills
description: Write this repo's Project settings for installed meung-skill skills into its AGENTS.md. Run once per repo, and again to change them.
disable-model-invocation: true
---

# Setup meung-skill skills

Writes the Project settings each installed meung-skill skill reads from the repo's `AGENTS.md` (or `CLAUDE.md` when `AGENTS.md` is missing). Ask, propose, confirm, then write.

## Process

1. **Find the skills to set up.** For each file in this folder other than `SKILL.md` (e.g. [`orchestrate.md`](orchestrate.md)), check that the skill it names is installed: a sibling folder beside this one, or listed in your available skills. Tell the user which skills you will set up and which you skip as not installed. When none are installed, stop and show `npx skills add W-Kanzashi/meung-skill`.
2. **Pick the target file and read existing settings.** Use `AGENTS.md` when it exists. When `AGENTS.md` is missing and `CLAUDE.md` exists: if `CLAUDE.md` only imports `@AGENTS.md`, use `AGENTS.md`; otherwise ask which file to write. When neither exists, create `AGENTS.md`. Read any existing skill sections from that file before gathering settings so re-runs can edit incrementally.
3. **Gather each skill's settings** by following its file, using any existing section as the baseline. Each file ends with the section to write.
4. **Show and confirm.** For each skill, show the existing section (when there is one) and the section you will write. Write only after the user says yes.
5. **Write.** Replace each existing section in place, or append it to the chosen file.

Done when every confirmed section is in the file and the user has seen the final text.
