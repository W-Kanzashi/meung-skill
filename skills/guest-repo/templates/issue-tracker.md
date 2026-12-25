# Issue tracker: GitHub, as a guest

Issues and specs live in the GitHub issues of `{{tracker}}`, which other people maintain. Use the `gh` CLI, and always pass `--repo {{tracker}}`: in a fork, `gh` may pick another repo.

## Reading

- **Issue**: `gh issue view <number> --repo {{tracker}} --json number,title,body,labels,comments`
- **List**: `gh issue list --repo {{tracker}} --state open --json number,title,labels`

"Fetch the relevant ticket" means reading an issue.

## Writing

Everything you write here is public and notifies the maintainers.

1. Write only when I ask for it. Running a skill that publishes, such as `/to-spec` or `/to-tickets`, counts as asking.
2. Before writing, follow the project's issue templates and contributing guide, and search for an existing issue about the same thing.
3. Show me the exact title and body of every issue or comment, and post once I agree.

"Publish to the issue tracker" means these steps, then:

<!-- if labels=local -->
```sh
gh issue create --repo {{tracker}} --title "..." --body "..."
```

I cannot set labels, assignees, sub-issues or blocking links in this repo. Leave them out of every `gh` command and use these instead:

- **Blocking**: a `Blocked by: #<n>, #<n>` line at the top of the issue body. An issue is unblocked when each of those is closed.
- **Parent**: `Part of #<n>` at the top of the body.
- **Labels, assignees and claims** are local, visible only to me:

  ```sh
  {{script}} labels                                  # every issue with local labels
  {{script}} labels 12                               # one issue
  {{script}} labels 12 --add ready-for-agent --remove needs-triage
  {{script}} labels 12 --assign me                   # claim it; --unassign to release
  ```

An issue's labels are its GitHub labels plus its local ones, so check both when a skill filters by label or looks for unlabelled issues. Local labels need no creation step. Closing an issue is also up to the maintainers, unless I opened it.
<!-- end -->
<!-- if labels=remote -->
```sh
gh issue create --repo {{tracker}} --title "..." --body "..." --label "..."
```

I can set labels here. Use the ones the project already has, and ask me before creating a new one. Link sub-issues and blockers with `gh issue edit <n> --add-sub-issue <n>` and `gh issue edit <n> --add-blocked-by <n>`.
<!-- end -->

## Triage roles

The skills' roles `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` and `wontfix` are label names as they stand, unless my instructions for this repo map them to others. A `/wayfinder` map is an issue labelled `wayfinder:map`, and its tickets are issues that say `Part of #<map>`.
