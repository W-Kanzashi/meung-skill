// Checks what no linter knows about this repo: each skill's frontmatter, its row in the README, and
// that relative links in Markdown files lead somewhere.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const problems = [];
const readme = readFileSync("README.md", "utf8");

for (const { name: folder } of readdirSync("skills", { withFileTypes: true })) {
  const file = `skills/${folder}/SKILL.md`;
  if (existsSync(file)) {
    const text = readFileSync(file, "utf8");
    const frontmatter = /^---\r?\n(?<body>[\s\S]*?)\r?\n---\r?\n/.exec(text)?.groups.body ?? "";
    const field = (key) =>
      new RegExp(`^${key}:\\s*(?<value>\\S.*)$`, "m").exec(frontmatter)?.groups.value;
    if (field("name") !== folder) problems.push(`${file}: \`name\` must be ${folder}`);
    if (field("description") === undefined) problems.push(`${file}: no \`description\``);
    if (!readme.includes(`](${file})`)) problems.push(`README.md: no row for ${folder}`);
  } else problems.push(`${file} is missing`);
}

const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.md"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter((file) => file !== "" && existsSync(file));
for (const file of files) {
  const prose = readFileSync(file, "utf8")
    .replaceAll(/^(?<fence>\s*`{3,})[\s\S]*?^\k<fence>/gm, "")
    .replaceAll(/`[^`\n]*`/g, "");
  for (const [, target] of prose.matchAll(/\]\((?<target>[^)\s]+)\)/g)) {
    const [path] = target.split("#");
    const isRelative = path !== "" && !/^[a-z][a-z+.-]*:/i.test(path);
    if (isRelative && !existsSync(join(dirname(file), decodeURI(path)))) {
      problems.push(`${file}: broken link to ${target}`);
    }
  }
}

for (const problem of problems) console.error(problem);
if (problems.length === 0) console.log("Skills and links are fine.");
else process.exitCode = 1;
