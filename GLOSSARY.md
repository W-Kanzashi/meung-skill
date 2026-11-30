# meung-skill

A package of agent skills distilled from real repos' agent instructions, installable with `npx skills` or by copying a skill folder into a repo.

## Language

**Skill**:
One self-contained folder of agent instructions in this package, loaded by an agent when its description matches the task.
_Avoid_: Plugin, prompt, rule

**Source repo**:
The repo whose agent instructions a Skill was distilled from.
_Avoid_: Origin, upstream

**Adopting repo**:
A repo that installs or copies a Skill from this package.
_Avoid_: Consumer, target repo, client

**Project settings**:
The values an Adopting repo declares in its own `AGENTS.md` (or `.agents/` files) to fit a Skill to that repo; a Skill falls back to its documented defaults for any setting left out.
_Avoid_: Config, overrides, parameters

**Setup skill**:
The Skill that writes an Adopting repo's Project settings for the package's other Skills.
_Avoid_: Configurator, installer

**Target**:
A provider, model and options that a child agent can be started on.
_Avoid_: CLI, agent

**Model family**:
A model maker's line of models, whichever provider serves it.
_Avoid_: Vendor, provider
