---
name: setup-meung-skills
description: Write this repo's Project settings for the meung-skill skills (orchestrate for now) into its AGENTS.md. Run once per repo, and again to change them.
disable-model-invocation: true
---

# Setup meung-skill skills

Writes the Project settings each installed meung-skill skill reads from the repo's `AGENTS.md`. Ask, propose, confirm, then write.

## Process

1. **Find the skills to set up.** For each file in this folder other than `SKILL.md` (one per skill: [`orchestrate.md`](orchestrate.md)), check that the skill it names is installed: a sibling folder beside this one, or listed in your available skills. Tell the user which skills you will set up and which you skip as not installed.
2. **Gather each skill's settings** by following its file. Each file ends with the section to write.
3. **Show and confirm.** Read the repo's `AGENTS.md`. For each skill, show the existing section (when there is one) and the section you will write. Write only after the user says yes.
4. **Write.** Replace each existing section in place, or append it to `AGENTS.md`. When `AGENTS.md` is missing and `CLAUDE.md` exists, ask which file to write; when neither exists, create `AGENTS.md`.

Done when every confirmed section is in the file and the user has seen the final text.
