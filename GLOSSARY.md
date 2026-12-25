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

**Guest repo**:
A repo the user works in but does not own, whose other contributors must not have to notice or adapt to the user's agent workflow.
_Avoid_: Foreign repo, external repo, third-party repo

**Project settings**:
The values an Adopting repo declares in its own `AGENTS.md` (or `.agents/` files) to fit a Skill to that repo; a Skill falls back to its documented defaults for any setting left out.
_Avoid_: Config, overrides, parameters

**Personal profile**:
The user's own workflow defaults, kept outside any repo and applied to every Guest repo.
_Avoid_: Global config, template, dotfiles

**Setup skill**:
The Skill that writes an Adopting repo's Project settings for the package's other Skills.
_Avoid_: Configurator, installer

**Stack**:
The tools and configuration this package installs in an Adopting repo: a core every repo gets, plus the Layers chosen for it.
_Avoid_: Toolchain, boilerplate, template

**Layer**:
An optional part of the Stack, chosen per Adopting repo and added on top of the core.
_Avoid_: Module, preset, add-on

**Target**:
A provider, model and options that a Child can be started on.
_Avoid_: CLI, agent

**Quota stop**:
The share of a usage limit already spent at which a Target is skipped.
_Avoid_: Threshold, cutoff

**Model family**:
A model maker's line of models, whichever provider serves it.
_Avoid_: Vendor, provider

**Orchestrator**:
The agent that holds the user's conversation, plans the request and starts Children for its parts.
_Avoid_: Parent, main agent, lead

**Child**:
An agent the Orchestrator starts on a Target to do one part of a request.
_Avoid_: Worker, helper

**Role**:
The kind of work a Child is given, which sets its deliverable and the models it is routed to.
_Avoid_: Job type, persona, specialty

**Review gate**:
The review a non-trivial change goes through before it is reported done, by a Child preferably outside every Author's Model family.
_Avoid_: Approval, sign-off, QA

**Author**:
A model that wrote production code merged into a change.
_Avoid_: Contributor, owner
