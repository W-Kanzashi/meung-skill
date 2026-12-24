// Sets up the core of the TypeScript Stack in a new folder, with today's versions, and proves it.
// Shows when a new release of a tool breaks `ts-stack`.
//
//   node scripts/try-stack.mjs <bun|pnpm> <new folder>
//
// This follows steps 3 to 9 of skills/ts-stack/SKILL.md for an empty repo without Layers: change both
// together.
import { execFileSync, execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [pm, target] = process.argv.slice(2);
if (!["bun", "pnpm"].includes(pm) || target === undefined) {
  console.error("Usage: node scripts/try-stack.mjs <bun|pnpm> <new folder>");
  process.exit(1);
}
const skill = resolve(import.meta.dirname, "../skills/ts-stack");
const dir = resolve(target);
mkdirSync(join(dir, "src"), { recursive: true });

const sh = (command) => {
  console.log(`$ ${command}`);
  try {
    execSync(command, { cwd: dir, stdio: "inherit" });
  } catch {
    console.error(`Failed: ${command}`);
    process.exit(1);
  }
};
const write = (file, text) => {
  writeFileSync(join(dir, file), text, { flag: "wx" });
};
const writeJson = (file, value) => {
  write(file, `${JSON.stringify(value, null, 2)}\n`);
};
const copy = (from, to, adapt = (text) => text) => {
  write(to, adapt(readFileSync(join(skill, "files", from), "utf8")));
};

const types = pm === "bun" ? "@types/bun" : "@types/node";
const packages = [
  "typescript",
  "oxlint",
  "oxlint-tsgolint",
  "oxfmt",
  "vite",
  "vitest",
  "varlock",
  "lefthook",
  types,
];
const found = execFileSync("node", [join(skill, "versions.mjs"), ...packages], {
  encoding: "utf8",
});
console.log(found);
const versions = Object.fromEntries(
  [...found.matchAll(/^(?<name>\S+) (?<version>\d\S*)/gm)].map(({ groups }) => [
    groups.name,
    groups.version,
  ]),
);
const { varlock, ...devDependencies } = versions;

const scripts = {
  start: `varlock run -- ${pm === "bun" ? "bun" : "node"} src/main.ts`,
  "env:check": "varlock load",
  typecheck: "tsc -p .",
  lint: "oxlint",
  format: "oxfmt",
  "format:check": "oxfmt --check",
  test: "varlock run -- vitest run",
  check: ["env:check", "typecheck", "lint", "format:check", "test"]
    .map((script) => `${pm} run ${script}`)
    .join(" && "),
  prepare: "lefthook install",
};
const pmVersion = execSync(`${pm} --version`, { cwd: dir, encoding: "utf8" }).trim();
writeJson("package.json", {
  name: "try-stack",
  private: true,
  type: "module",
  packageManager: `${pm}@${pmVersion}`,
  scripts,
  dependencies: { varlock },
  devDependencies,
});
writeJson("tsconfig.json", {
  extends: "./tsconfig.base.json",
  compilerOptions: { types: [pm === "bun" ? "bun" : "node"] },
  include: ["src", "*.ts"],
});
copy("tsconfig.base.json", "tsconfig.base.json");
copy("oxlintrc.json", ".oxlintrc.json");
copy("oxfmtrc.json", ".oxfmtrc.json");
copy("gitattributes", ".gitattributes");
copy("env.schema", ".env.schema");
copy("lefthook.yml", "lefthook.yml", (text) => text.replace("<pm>", pm));
write(
  ".gitignore",
  "node_modules/\ndist/\ncoverage/\n*.tsbuildinfo\n.env\n.env.*\n!.env.schema\nenv.d.ts\n",
);
if (pm === "bun") write("bunfig.toml", "env = false\n\n[install]\nminimumReleaseAge = 86400\n");
else write("pnpm-workspace.yaml", "allowBuilds:\n  lefthook: false\n");
write("src/greet.ts", "export const greet = (name: string) => `Hello, ${name}!`;\n");
write(
  "src/greet.test.ts",
  `import { expect, test } from "vitest";

import { greet } from "./greet.ts";

test("greets by name", () => {
  expect(greet("Ada")).toBe("Hello, Ada!");
});
`,
);
write(
  "src/main.ts",
  `import { ENV } from "varlock/env";

import { greet } from "./greet.ts";

console.log(greet(ENV.LOG_LEVEL));
`,
);

sh("git init -b main");
sh(`${pm} install`);
sh(`${pm} run format`);
sh(`${pm} run start`);
// Lefthook needs a commit, and this one runs no hook of its own.
sh("git add -A");
sh('git -c user.name=try-stack -c user.email=try-stack@localhost commit -q -m "Set up the Stack"');
sh(`node "${join(skill, "prove.mjs")}" --hook`);
