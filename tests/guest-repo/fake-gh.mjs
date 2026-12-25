// Stands in for `gh` in the scenario runner. FAKE_GH holds the repos it knows; FAKE_GH_LOG collects the posted issues.
import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";

const repos = JSON.parse(process.env.FAKE_GH);
const [, , group, action, ...rest] = process.argv;
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const find = (name) =>
  repos[name?.toLowerCase()] ?? fail(`Could not resolve to a Repository with the name '${name}'.`);

if (group === "repo" && action === "view") {
  console.log(JSON.stringify(find(rest[0])));
} else if (group === "issue" && action === "create") {
  const { repo, title, label } = parseArgs({
    args: rest,
    options: {
      repo: { type: "string" },
      title: { type: "string" },
      body: { type: "string" },
      label: { type: "string" },
    },
  }).values;
  const { nameWithOwner, viewerPermission } = find(repo);
  if (label && viewerPermission === "READ") fail("could not add label: you do not have permission");
  appendFileSync(
    process.env.FAKE_GH_LOG,
    `${JSON.stringify({ repo: nameWithOwner, title, label: label ?? null })}\n`,
  );
  console.log(`https://github.com/${nameWithOwner}/issues/12`);
} else {
  fail(`fake gh does not know: ${process.argv.slice(2).join(" ")}`);
}
