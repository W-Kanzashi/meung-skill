# Set up orchestrate

Writes the `## Subagents` section in the format defined under Project settings in the orchestrate skill's `SKILL.md` (`../orchestrate/SKILL.md`). Read that format first.

1. **Check for T3 Code.** Call `orchestrator_capabilities`. When the tool is missing, stop: orchestrate needs T3 Code.
2. **List what can run a child.** Take every provider with `canRunChildTask: true` and no constraint. Show Claude (`claudeAgent`), Antigravity, Codex and OpenCode providers first, then the rest, each with its models. A provider showing `omittedModels` has more: run `orchestrator_capabilities` with `search` for any model the user names. Leave out models whose id is `default` or whose label is "Auto": they switch makers, so the review gate cannot give them a family.
3. **Pick targets.** The user picks the models to use. For each one:
   - **Providers**: when several providers offer it, which ones and in what order.
   - **Options**: each option's value, from the values `orchestrator_capabilities` allows. An option left alone is written as "model default".
   - **Family**: infer it from the model id (`claude-*` is Claude, `gemini-*` Gemini, `gpt-*` GPT, `glm-*` GLM, and so on); ask when the id does not tell.

   One provider and one family is a valid setup.
4. **Assign roles.** For `implementation`, `design`, `test`, `research` and `general`, the user picks a first choice and a fallback from the picked models. Either may stay empty: the orchestrator then does that part itself.
5. **Order the review chain.** The user lists picked models in the order to try them. Point out that a chain holding families outside the role models' gives cross-family reviews; a single-family chain gives "same-family review" at best.
6. **Build the section**: the trigger line copied from the format, then the targets table, the roles table and the review chain line.
