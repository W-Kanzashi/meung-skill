// Checks that every script parses and every relative Markdown link points at a file.
// Usage: node tests/static.mjs
import { execFile, execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" })
  .split("\0")
  .filter((file) => file && existsSync(join(ROOT, file)));
const scripts = files.filter((file) => file.endsWith(".mjs"));
const docs = files.filter((file) => file.endsWith(".md"));

const syntaxError = (file) =>
  new Promise((done) => {
    execFile(process.execPath, ["--check", join(ROOT, file)], (error, _, stderr) => done(error ? [`${file}: ${stderr.trim()}`] : []));
  });

const deadLinks = (file) => {
  // Links inside code are examples. Blank them, but keep the line breaks so line numbers hold.
  const text = readFileSync(join(ROOT, file), "utf8").replace(/^ *(```+)[\s\S]*?^ *\1|`[^`\n]*`/gm, (code) => code.replace(/[^\n]/g, " "));
  return [...text.matchAll(/\]\((?![a-z]+:|#)([^)\s#]+)/gi)]
    .filter(([, target]) => !existsSync(join(ROOT, dirname(file), decodeURI(target))))
    .map(({ 1: target, index }) => `${file}:${text.slice(0, index).split("\n").length}: dead link to ${target}`);
};

const problems = [...(await Promise.all(scripts.map(syntaxError))), ...docs.map(deadLinks)].flat();
for (const problem of problems) console.log(problem);
console.log(`${scripts.length} scripts and ${docs.length} Markdown files checked, ${problems.length} problems.`);
process.exitCode = problems.length ? 1 : 0;
