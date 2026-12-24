// Proves that `check` catches what it should: adds defects in new files, runs `check`, confirms that it
// fails because of each of them, and removes the files again. Existing files are never touched. Run it
// in the root of the repo that has the Stack:
//
//   node prove.mjs                    the core, plus the Layers it finds in the repo
//   node prove.mjs --hook             also the pre-push hook
//   node prove.mjs --known-failures   `check` already failed before: run each script on its own
//
// To save time, defects for the same script share one run. Each has its own file name, so the output
// still says which were caught, and one that is missing gets a run of its own.
//
// Exits with 1 when a defect gets through. "skip" lines need a proof by hand, or don't apply.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { stripVTControlCharacters } from "node:util";

const TIMEOUT = 5 * 60 * 1000;
const PROBE = "ts-stack-probe";

const flags = new Set(process.argv.slice(2));
for (const flag of flags) {
  if (flag !== "--hook" && flag !== "--known-failures") {
    console.error("Usage: node prove.mjs [--hook] [--known-failures]");
    process.exit(1);
  }
}
const stop = (message) => {
  console.error(message);
  process.exit(1);
};

// The repo

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const listFiles = () =>
  git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    .split("\0")
    .filter((file) => file !== "" && existsSync(file));
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const read = (file) => (existsSync(file) ? readFileSync(file, "utf8") : "");

if (!existsSync("package.json")) stop("No package.json here: run this in the root of the repo.");
const root = readJson("package.json");
const pm = /^(bun|pnpm)@/.exec(root.packageManager ?? "")?.[1];
if (pm === undefined) stop("`packageManager` in package.json must name bun or pnpm.");
if (root.scripts?.check === undefined) stop("package.json has no `check` script.");

const files = listFiles();
const leftover = files.find((file) => file.includes(PROBE));
if (leftover !== undefined) stop(`${leftover} is left over from an earlier run: delete it first.`);

const packages = files
  .filter((file) => basename(file) === "package.json")
  .map((file) => {
    const dir = dirname(file);
    const { name, scripts = {}, dependencies = {}, devDependencies = {} } = readJson(file);
    const has = (path) => existsSync(join(dir, path));
    return {
      dir,
      name,
      scripts,
      dependencies: { ...dependencies, ...devDependencies },
      source: has("src") ? posix.join(dir, "src") : dir,
      tsconfig: read(join(dir, "tsconfig.json")),
      has,
    };
  });
const typed = packages.filter(
  ({ dir, scripts, tsconfig }) =>
    tsconfig !== "" && (dir === "." || scripts.typecheck !== undefined),
);
if (typed.length === 0) stop("Found no package with a tsconfig.json and a `typecheck` script.");
const at = ({ dir }) => (dir === "." ? "" : ` in ${dir}`);

// Running commands

const written = new Set();
const removeProbes = () => {
  for (const file of written) rmSync(file, { force: true });
  written.clear();
};
let child;
const killChild = () => {
  if (child === undefined) return;
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else process.kill(-child.pid, "SIGKILL");
  } catch {
    // It ended by itself in the meantime.
  }
};
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    killChild();
    removeProbes();
    process.exit(130);
  });
}
process.on("exit", removeProbes);

const run = (command, env = {}) =>
  // oxlint-disable-next-line promise/avoid-new -- spawn has no promise form that keeps the output
  new Promise((done, reject) => {
    const { FORCE_COLOR: _, ...inherited } = process.env;
    child = spawn(command, {
      shell: true,
      detached: process.platform !== "win32",
      env: { ...inherited, NO_COLOR: "1", ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding("utf8");
      stream.on("data", (text) => {
        output += text;
      });
    }
    const timer = setTimeout(() => {
      output += `\nStopped after ${TIMEOUT / 60_000} minutes.`;
      killChild();
    }, TIMEOUT);
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      child = undefined;
      done({ failed: code !== 0, output: stripVTControlCharacters(output) });
    });
  });

const write = (file, text) => {
  // "wx" refuses to overwrite.
  if (!written.has(file)) writeFileSync(file, text, { flag: "wx" });
  else writeFileSync(file, text);
  written.add(file);
};
const oxfmt = pm === "bun" ? "bunx --no-install oxfmt" : "pnpm exec oxfmt";
// Probes follow the repo's own style, so that `format:check` does not stop `check` too early.
const format = (paths) => run(`${oxfmt} ${paths.map((path) => `"${path}"`).join(" ")}`);

// Reporting

let failures = 0;
let skips = 0;
const report = (status, script, title, detail = "") => {
  if (status === "FAIL") failures += 1;
  if (status === "skip") skips += 1;
  console.log(`${status.padEnd(4)}  ${script.padEnd(12)}  ${title}${detail && `: ${detail}`}`);
};
const showTail = (output) => {
  const lines = output.trimEnd().split("\n").slice(-25);
  console.log(lines.map((line) => `      | ${line.trimEnd()}`).join("\n"));
};

const known = flags.has("--known-failures");
// A defect is { title, file, text, mark }: the output must name both the file and the mark.
const attempt = async (command, defects, env) => {
  try {
    for (const { file, text } of defects) if (file !== undefined) write(file, text);
    const styled = defects.filter(({ file, unformatted }) => file !== undefined && !unformatted);
    if (styled.length > 0) await format(styled.map(({ file }) => file));
    const { failed, output } = await run(command, env);
    const isCaught = ({ file, mark = "" }) =>
      failed && output.includes(mark) && (file === undefined || output.includes(basename(file)));
    return { output, caught: new Set(defects.filter(isCaught)) };
  } finally {
    removeProbes();
  }
};
const prove = async (script, defects, { env, command } = {}) => {
  if (defects.length === 0) return;
  const name = known ? script : "check";
  if (command === undefined && root.scripts[name] === undefined) {
    for (const { title } of defects) report("skip", script, title, `no \`${name}\` script`);
    return;
  }
  const line = command ?? `${pm} run ${name}`;
  const together = await attempt(line, defects, env);
  for (const defect of defects) {
    let { caught, output } = together;
    // Scripts that run one package after another stop at the first defect.
    if (!caught.has(defect) && defects.length > 1) {
      ({ caught, output } = await attempt(line, [defect], env));
    }
    report(caught.has(defect) ? "ok" : "FAIL", script, defect.title);
    if (!caught.has(defect)) showTail(output);
  }
};

// The proofs

const statusBefore = git("status", "--porcelain");
if (known) report("skip", "check", "passes without a defect", "--known-failures");
else {
  const { failed, output } = await run(`${pm} run check`);
  if (failed) {
    showTail(output);
    stop("`check` fails without any defect: fix that first, or pass --known-failures.");
  }
  report("ok", "check", "passes without a defect");
}

const typeError = (target, index) => ({
  title: `type error${at(target)}`,
  file: `${target.source}/${PROBE}-type-${index}.ts`,
  text: 'export const probe: number = "x";\n',
  mark: "TS2322",
});
const effectError = (target, index) => ({
  title: `Effect diagnostic${at(target)}`,
  file: `${target.source}/${PROBE}-effect-${index}.ts`,
  text: [
    'import { Effect } from "effect";',
    "",
    "export const probe = Effect.gen(function* () {",
    "  return yield* Effect.succeed(1);",
    "});",
    "",
  ].join("\n"),
  mark: "unnecessaryEffectGen",
});
await prove("typecheck", [
  ...typed.map(typeError),
  ...typed.filter(({ tsconfig }) => tsconfig.includes("tsconfig.effect.json")).map(effectError),
]);

const [first] = typed;
const apps = typed.filter(({ dependencies }) => dependencies.next !== undefined);
await prove("lint", [
  {
    title: "== instead of ===",
    file: `${first.source}/${PROBE}-equality.ts`,
    text: "export const isOne = (value: number) => value == 1;\n",
    mark: "(eqeqeq)",
  },
  {
    title: "unhandled promise (type-aware)",
    file: `${first.source}/${PROBE}-promise.ts`,
    text: "export const start = () => {\n  Promise.resolve(1);\n};\n",
    mark: "(no-floating-promises)",
  },
  ...apps.flatMap((target, index) =>
    ["jsx-a11y(alt-text)", "next(no-img-element)"].map((mark, part) => ({
      title: `${mark}${at(target)}`,
      file: `${target.source}/${PROBE}-image-${index}-${part}.tsx`,
      text: 'export const Probe = () => <img src="/a.png" />;\n',
      mark,
    })),
  ),
]);

await prove("format:check", [
  {
    title: "bad spacing",
    file: `${first.source}/${PROBE}-spacing.ts`,
    text: "export   const   probe   =   1;\n",
    unformatted: true,
  },
]);

const isTest = /\.(?<kind>test|spec)\.[cm]?[jt]sx?$/;
const owner = (file) =>
  packages
    .filter(({ dir }) => dir === "." || file.startsWith(`${dir}/`))
    .toSorted((a, b) => b.dir.length - a.dir.length)[0];
const tested = new Map();
for (const file of files.filter((path) => isTest.test(path))) {
  const target = owner(file);
  if (!tested.has(target)) tested.set(target, file);
}
if (tested.size === 0) report("skip", "test", "failing test", "the repo has no tests");
const failingTests = [...tested].flatMap(([target, file], index) => {
  const title = `failing test${at(target)}`;
  const usesBun = /\bbun test\b/.test(target.scripts.test ?? root.scripts.test ?? "");
  const usesVitest = [target.dependencies, root.dependencies, root.devDependencies].some(
    (dependencies) => dependencies?.vitest !== undefined,
  );
  if (!usesBun && !usesVitest) {
    report("skip", "test", title, "neither Vitest nor bun test");
    return [];
  }
  const { kind } = isTest.exec(file).groups;
  const mark = `ts-stack probe ${index} fails on purpose`;
  const text = [
    `import { expect, test } from "${usesBun ? "bun:test" : "vitest"}";`,
    "",
    `test("${mark}", () => {`,
    "  expect(1).toBe(2);",
    "});",
    "",
  ].join("\n");
  const probe = posix.join(dirname(file), `${PROBE}-${index}.${kind}.ts`);
  return [{ title, file: probe, text, mark }];
});
await prove("test", failingTests);

// The value comes from a shell variable, which wins over every .env file.
const schemas = files.filter((file) => basename(file) === ".env.schema");
if (schemas.length === 0) report("skip", "env:check", "rejected value", "no .env.schema");
for (const schema of schemas) {
  const title = `rejected value${at({ dir: dirname(schema) })}`;
  const typedVariable = /@type=(?!string\b)\w+.*\r?\n(?:#.*\r?\n)*(?<name>[A-Za-z_]\w*)=/;
  const name = typedVariable.exec(read(schema))?.groups.name;
  if (name === undefined) report("skip", "env:check", title, "no variable with a type to break");
  else {
    const env = { [name]: "ts-stack probe" };
    await prove("env:check", [{ title: `${title} (${name})`, mark: name }], { env });
  }
}

if (existsSync("nx.json")) {
  const [edge] = typed.flatMap((user) =>
    typed
      .filter((lib) => lib !== user && user.dependencies[lib.name] !== undefined)
      .map((lib) => ({ user, lib })),
  );
  const title = "type change in another package, warm cache";
  if (edge === undefined) report("skip", "typecheck", title, "no package uses another one");
  else {
    const shared = `${edge.lib.source}/${PROBE}-shared.ts`;
    const user = `${edge.user.source}/${PROBE}-user.ts`;
    const from = posix.relative(edge.user.source, shared);
    try {
      write(shared, "export const shared = (value: string) => value;\n");
      write(user, `import { shared } from "${from}";\n\nexport const used = shared("x");\n`);
      const before = await run(`${pm} run typecheck`);
      write(shared, "export const shared = (value: number) => value;\n");
      const after = await run(`${pm} run typecheck`);
      const caught = after.failed && after.output.includes(basename(user));
      const works = (known || !before.failed) && caught;
      report(works ? "ok" : "FAIL", "typecheck", `${title} (${edge.lib.dir} -> ${edge.user.dir})`);
      if (!works) showTail(caught ? before.output : after.output);
    } finally {
      removeProbes();
    }
  }
}

if (flags.has("--hook")) {
  const title = "hook stops a push with a type error";
  let hasCommit = true;
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", "HEAD"], { stdio: "ignore" });
  } catch {
    hasCommit = false;
  }
  if (hasCommit) {
    const defect = { ...typeError(first, 0), title };
    await prove("pre-push", [defect], { command: "git hook run pre-push" });
  } else
    report("skip", "pre-push", title, "Lefthook needs a commit; run --hook again after the first");
}

if (apps.length > 0) {
  const { failed, output } = await run(`${pm} run build`);
  const usesVarlock = apps.some(({ has }) => has(".env.schema"));
  const works = !failed && (!usesVarlock || output.includes("loaded by varlock"));
  report(works ? "ok" : "FAIL", "build", "passes, with env from Varlock");
  if (!works) showTail(output);
}

// Everything is as it was

if (!known) {
  const { failed, output } = await run(`${pm} run check`);
  report(failed ? "FAIL" : "ok", "check", "passes again");
  if (failed) showTail(output);
}
const statusAfter = git("status", "--porcelain");
report(statusAfter === statusBefore ? "ok" : "FAIL", "git status", "same files as before");
if (statusAfter !== statusBefore) showTail(statusAfter);

const summary = failures === 0 ? "Every defect tried was caught" : `${failures} failed`;
console.log(`\n${summary}${skips === 0 ? "" : `, ${skips} skipped`}.`);
process.exitCode = failures === 0 ? 0 : 1;
