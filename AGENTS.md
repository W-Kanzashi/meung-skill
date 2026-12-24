## Agent skills

### Issue tracker

Issues live in GitHub Issues on W-Kanzashi/meung-skill, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Testing skills

Run `pnpm run check` before you report a change as done. After adding or changing a skill, try it with a fresh agent. Read `docs/agents/testing-skills.md` before you test a skill, change its script or templates, or measure what Claude Code loads.
