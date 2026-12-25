// Copies the user's private agent workflow into a guest repo's worktrees, where git ignores it.
// Usage: node guest-repo.mjs <command>, from inside the repo. Run it without a command for the list.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = `Commands:
  init                      recognise this repo and write its repo.json
  set <key>=<value>...      change repo.json: tracker=<owner>/<name>, labels=local|remote, docs=ask|commit|private
  sync [--all]              copy the workflow into this worktree, or into every worktree
  save [--merged] <file>... keep a glossary or ADR private, and copy it to every worktree
  release <file>...         stop keeping a file private: it stays in this worktree, visible to git
  labels [<issue> [--add a,b] [--remove a,b] [--assign <who>] [--unassign]]
                            read or change the local labels
  status                    show settings and the state of each copied file
  remove                    delete the copies from every worktree; ~/.meung-skill keeps the originals`;

const SCRIPT = fileURLToPath(import.meta.url);
const HOME = process.env.MEUNG_SKILL_HOME ?? join(homedir(), ".meung-skill");
const PROFILE = join(HOME, "profile");
const BLOCK = /# guest-repo:start\n[\s\S]*?# guest-repo:end\n?/;
const CHOICES = { labels: ["local", "remote"], docs: ["ask", "commit", "private"] };

class Stop extends Error {}
const stop = (message) => {
  throw new Stop(message);
};

// --- Small helpers

const posix = (path) => path.replaceAll("\\", "/");
const hash = (text) => createHash("sha256").update(text).digest("hex");
const read = (path) => (fs.existsSync(path) ? fs.readFileSync(path, "utf8") : undefined);
const write = (path, text) => {
  fs.mkdirSync(dirname(path), { recursive: true });
  // Rename, so that a reader in another worktree never sees half a file.
  fs.writeFileSync(`${path}.${process.pid}.tmp`, text);
  fs.renameSync(`${path}.${process.pid}.tmp`, path);
};
const readJson = (path) => JSON.parse(read(path) ?? "{}");
const writeJson = (path, value) => write(path, `${JSON.stringify(value, null, 2)}\n`);

const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trimEnd();
const tryGit = (cwd, ...args) => {
  try {
    return git(cwd, ...args);
  } catch {
    return undefined;
  }
};

const listFiles = (folder, prefix = "") =>
  fs.existsSync(join(folder, prefix))
    ? fs.readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
        const path = prefix ? `${prefix}/${entry.name}` : entry.name;
        return entry.isDirectory() ? listFiles(folder, path) : [path];
      })
    : [];

/** Deletes a file and the folders it leaves empty. */
const removeFile = (root, file) => {
  fs.rmSync(join(root, file), { force: true });
  for (let folder = dirname(file); folder !== "."; folder = dirname(folder)) {
    try {
      fs.rmdirSync(join(root, folder));
    } catch {
      return;
    }
  }
};

// --- The repo

/** `https://host/owner/name.git`, `git@host:owner/name.git` or `ssh://git@host:22/owner/name` to `host/owner/name`. */
const repoKey = (url) => {
  const match =
    url.match(/^[a-z+]+:\/\/(?:[^@/]*@)?([^/:]+)(?::\d+)?\/(.+)$/i) ??
    url.match(/^(?:[^@/]*@)?([^/:]{2,}):(?!\/\/)(.+)$/);
  const parts =
    match &&
    [
      match[1],
      ...match[2]
        .replace(/\/+$/, "")
        .replace(/\.git$/, "")
        .split("/"),
    ].map((part) => part.toLowerCase());
  if (
    !parts ||
    parts.length < 2 ||
    parts.some((part) => !/^[\w.~-]+$/.test(part) || /^\.+$/.test(part))
  ) {
    stop(`Cannot tell which repo this is from its origin address: ${url}`);
  }
  return parts.join("/");
};

const openRepo = (cwd) => {
  const root = tryGit(cwd, "rev-parse", "--show-toplevel") ?? stop("This is not a git repo.");
  const origin =
    tryGit(root, "remote", "get-url", "origin") ??
    stop("This repo has no `origin` remote, which is how guest-repo recognises it.");
  const key = repoKey(origin);
  const store = join(HOME, "repos", ...key.split("/"));
  return {
    root,
    key,
    store,
    settingsPath: join(store, "repo.json"),
    privateFolder: join(store, "private"),
  };
};

const settingsOf = (repo) => {
  if (!fs.existsSync(repo.settingsPath))
    stop(`${repo.key} is not set up. Run /guest-repo in it first.`);
  return readJson(repo.settingsPath);
};

const worktreesOf = (repo) =>
  git(repo.root, "worktree", "list", "--porcelain")
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length))
    .filter((path) => tryGit(path, "rev-parse", "--is-inside-work-tree") === "true");

const isTracked = (root, file) => git(root, "ls-files", "--", `:(literal)${file}`) !== "";

// What was last copied into a worktree, by file. It lives in that worktree's own git folder.
const manifestPath = (root) =>
  resolve(root, git(root, "rev-parse", "--git-path", "guest-repo.json"));

// --- The files to copy

const fill = (template, values) =>
  template.replace(
    /\{\{(\w+)\}\}/g,
    (_, name) => values[name] ?? stop(`Unknown placeholder ${name}`),
  );

/** `<!-- if labels=local -->...<!-- end -->` keeps its body only when the setting has that value. */
const template = (name, settings, values) => {
  const text = fs
    .readFileSync(join(dirname(SCRIPT), "templates", name), "utf8")
    .replaceAll("\r\n", "\n");
  const chosen = text.replace(
    /<!-- if (\w+)=(\w+) -->\n([\s\S]*?)<!-- end -->\n/g,
    (_, key, value, body) => (String(settings[key]) === value ? body : ""),
  );
  return fill(chosen, values);
};

/** The settings files for one worktree. They are generated, so a copy is always safe to replace. */
const settingsFiles = (repo, root) => {
  const settings = settingsOf(repo);
  const [owner] = (settings.tracker ?? "").split("/");
  const hasClaudeMd = ["CLAUDE.md", ".claude/CLAUDE.md"].some((file) =>
    fs.existsSync(join(root, file)),
  );
  const flags = { ...settings, agentsOnly: !hasClaudeMd && fs.existsSync(join(root, "AGENTS.md")) };
  const values = {
    script: `node "${posix(SCRIPT)}"`,
    store: posix(repo.store),
    profile: posix(PROFILE),
    tracker: settings.tracker ?? "",
    owner,
  };

  const own = [
    ["My instructions", read(join(PROFILE, "instructions.md"))],
    ["My instructions for this repo", read(join(repo.store, "instructions.md"))],
  ];
  const instructions = [
    template("CLAUDE.local.md", flags, values),
    ...own
      .filter(([, text]) => text?.trim())
      .map(([title, text]) => `# ${title}\n\n${text.trim()}\n`),
  ];

  const tracker =
    read(join(repo.store, "issue-tracker.md")) ??
    (settings.tracker ? template("issue-tracker.md", flags, values) : undefined);
  const orchestrate =
    read(join(repo.store, "orchestrate.md")) ?? read(join(PROFILE, "orchestrate.md"));
  const files = { "CLAUDE.local.md": instructions.join("\n") };
  files[".agents/issue-tracker.md"] =
    tracker ??
    stop(
      `${repo.key} is not on GitHub: describe its issue tracker in ${posix(join(repo.store, "issue-tracker.md"))} first.`,
    );
  if (orchestrate) files[".agents/orchestrate.md"] = orchestrate;
  return files;
};

const privateFiles = (repo) =>
  Object.fromEntries(
    listFiles(repo.privateFolder).map((file) => [file, read(join(repo.privateFolder, file))]),
  );

// --- Copying

const excludePath = (root) => resolve(root, git(root, "rev-parse", "--git-path", "info/exclude"));

const writeExclude = (root, files) => {
  const path = excludePath(root);
  const rest = (read(path) ?? "").replaceAll("\r\n", "\n").replace(BLOCK, "");
  const lines = [...files]
    .toSorted((a, b) => (a < b ? -1 : 1))
    .map((file) => `/${file.replace(/[\\*?[\]]/g, "\\$&")}`);
  const block = lines.length ? `# guest-repo:start\n${lines.join("\n")}\n# guest-repo:end\n` : "";
  write(path, rest + (rest && !rest.endsWith("\n") && block ? "\n" : "") + block);
};

const hasLinkedFolder = (root, file) => {
  for (let folder = dirname(file); folder !== "."; folder = dirname(folder)) {
    if (fs.lstatSync(join(root, folder), { throwIfNoEntry: false })?.isSymbolicLink()) return true;
  }
  return false;
};

/** Copies everything into one worktree. Checks come first, so that a stop changes nothing. */
const syncWorktree = (repo, root) => {
  const settings = settingsFiles(repo, root);
  const kept = privateFiles(repo);
  const manifest = readJson(manifestPath(root));
  const all = { ...kept, ...settings };

  for (const [file, text] of Object.entries(settings)) {
    if (isTracked(root, file))
      stop(`The project tracks ${file}, so your copy cannot be hidden. Nothing was changed.`);
    const current = read(join(root, file));
    if (current !== undefined && current !== text && !manifest[file])
      stop(
        `${file} already exists and guest-repo did not write it. Move what you need into ${posix(HOME)}, then delete it. Nothing was changed.`,
      );
  }
  for (const file of Object.keys(all))
    if (hasLinkedFolder(root, file))
      stop(
        `${file} is inside a linked folder, so the copy would land elsewhere. Nothing was changed.`,
      );

  const previousExclude = read(excludePath(root));
  writeExclude(root, Object.keys(all));
  const visible = Object.keys(all).filter(
    (file) =>
      !isTracked(root, file) && tryGit(root, "check-ignore", "-q", "--", file) === undefined,
  );
  if (visible.length) {
    write(excludePath(root), previousExclude ?? "");
    stop(`The project's .gitignore forces git to show ${visible.join(", ")}. Nothing was changed.`);
  }

  const report = [];
  const next = {};
  for (const [file, text] of Object.entries(all)) {
    const current = read(join(root, file));
    const base = manifest[file];
    const isPrivate = !(file in settings);
    if (isPrivate && isTracked(root, file)) {
      report.push({
        file,
        state: "theirs",
        note: `the project now has its own; yours is in ${posix(join(repo.privateFolder, file))}`,
      });
      continue;
    }
    const isEdited = current !== undefined && current !== text && hash(current) !== base;
    if (isPrivate && isEdited) {
      const isConflict = hash(text) !== base;
      next[file] = base;
      report.push(
        isConflict
          ? { file, state: "conflict", note: "changed here and in another worktree" }
          : { file, state: "unsaved", note: "edited here, not saved yet" },
      );
      continue;
    }
    if (current !== text) write(join(root, file), text);
    next[file] = hash(text);
    report.push({
      file,
      state: current === text ? "same" : "copied",
      note: isEdited ? "replaced edits made to the copy" : "",
    });
  }
  for (const [file, base] of Object.entries(manifest)) {
    const current = read(join(root, file));
    if (file in all || current === undefined || isTracked(root, file)) continue;
    if (hash(current) === base) removeFile(root, file);
    report.push(
      hash(current) === base
        ? { file, state: "deleted", note: "no longer part of your workflow" }
        : { file, state: "left", note: "no longer part of your workflow, but edited here" },
    );
  }
  writeJson(manifestPath(root), next);
  return report;
};

const printReport = (root, report) => {
  console.log(posix(root));
  for (const { file, state, note } of report)
    console.log(`  ${state.padEnd(8)} ${file}${note ? ` (${note})` : ""}`);
};

/** Syncs several worktrees. One that stops does not hold back the others. */
const syncAll = (repo, roots) => {
  let isClean = true;
  for (const root of roots) {
    try {
      const report = syncWorktree(repo, root);
      printReport(root, report);
      if (report.some(({ state }) => state === "conflict")) isClean = false;
    } catch (error) {
      if (!(error instanceof Stop)) throw error;
      console.log(`${posix(root)}\n  stopped  ${error.message}`);
      isClean = false;
    }
  }
  if (!isClean) process.exitCode = 1;
};

/** A path the user typed, relative to the repo root. */
const repoFile = (repo, input) => {
  // git resolves links and short names in the root, so resolve them in the folder part of the input too.
  const absolute = resolve(input);
  const folder = fs.existsSync(dirname(absolute))
    ? fs.realpathSync.native(dirname(absolute))
    : dirname(absolute);
  const file = posix(
    relative(
      fs.realpathSync.native(repo.root),
      join(folder, absolute.slice(dirname(absolute).length)),
    ),
  );
  if (!file || file.startsWith("../") || isAbsolute(file) || file.startsWith(".git/"))
    stop(`${input} is not a file of this repo.`);
  return file;
};

// --- Commands

/** Asks GitHub for a repo's parent and the user's rights on it. */
const lookUp = (name) => {
  const args = ["repo", "view", name, "--json", "nameWithOwner,isFork,parent,viewerPermission"];
  const fake = process.env.GUEST_REPO_GH; // the scenario runner's stand-in for `gh`
  try {
    return JSON.parse(
      execFileSync(fake ? process.execPath : "gh", fake ? [fake, ...args] : args, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    );
  } catch (error) {
    const reason = [error.stderr, error.message].find(Boolean);
    return stop(`\`gh repo view ${name}\` failed: ${String(reason).trim()}`);
  }
};

/** Whether the script writes this file itself, so that removing it loses nothing. */
const isGenerated = (file) =>
  ["CLAUDE.local.md", ".agents/issue-tracker.md", ".agents/orchestrate.md"].includes(file);

const commands = {
  init(repo) {
    const existing = readJson(repo.settingsPath);
    const [host, ...path] = repo.key.split("/");
    const found = { tracker: null, labels: "local" };
    if (host === "github.com") {
      const origin = lookUp(path.join("/"));
      const project = origin.isFork
        ? lookUp(`${origin.parent.owner.login}/${origin.parent.name}`)
        : origin;
      found.tracker = project.nameWithOwner;
      found.labels = ["TRIAGE", "WRITE", "MAINTAIN", "ADMIN"].includes(project.viewerPermission)
        ? "remote"
        : "local";
      console.log(
        `Your access to ${project.nameWithOwner}: ${project.viewerPermission}${origin.isFork ? ` (origin is the fork ${origin.nameWithOwner})` : ""}`,
      );
    }
    writeJson(repo.settingsPath, { docs: "ask", ...existing, ...found });
    commands.status(repo);
  },

  set(repo, args) {
    const settings = settingsOf(repo);
    for (const arg of args) {
      const [, key, value] =
        arg.match(/^(tracker|labels|docs)=(.+)$/) ?? stop(`Cannot set \`${arg}\`.\n${USAGE}`);
      if (CHOICES[key] && !CHOICES[key].includes(value))
        stop(`${key} is one of: ${CHOICES[key].join(", ")}`);
      settings[key] = value;
    }
    writeJson(repo.settingsPath, settings);
    // Only worktrees that already have the workflow: changing a setting is no reason to add it to others.
    syncAll(
      repo,
      worktreesOf(repo).filter((root) => fs.existsSync(manifestPath(root))),
    );
  },

  sync(repo, args) {
    settingsOf(repo);
    syncAll(repo, args.includes("--all") ? worktreesOf(repo) : [repo.root]);
  },

  save(repo, args) {
    settingsOf(repo);
    const isMerged = args.includes("--merged");
    const files = args.filter((arg) => arg !== "--merged").map((arg) => repoFile(repo, arg));
    if (!files.length) stop(USAGE);
    const generated = settingsFiles(repo, repo.root);
    const manifest = readJson(manifestPath(repo.root));
    for (const file of files) {
      const current = read(join(repo.root, file)) ?? stop(`${file} does not exist.`);
      const saved = read(join(repo.privateFolder, file));
      if (file in generated)
        stop(`${file} is generated. Edit its source in ${posix(HOME)} instead.`);
      if (isTracked(repo.root, file))
        stop(
          `The project tracks ${file}, so edits to it cannot be hidden. Undo them and put your additions in ${file.replace(/(\.\w+)?$/, ".local$1")}, then save that.`,
        );
      if (saved !== undefined && saved !== current && hash(saved) !== manifest[file] && !isMerged) {
        stop(
          `${file} was also changed in another worktree. Nothing was saved.\nMerge ${posix(join(repo.privateFolder, file))} into ${posix(join(repo.root, file))}, then run: save --merged ${file}`,
        );
      }
    }
    for (const file of files) {
      const current = read(join(repo.root, file));
      write(join(repo.privateFolder, file), current);
      manifest[file] = hash(current);
    }
    writeJson(manifestPath(repo.root), manifest);
    syncAll(repo, worktreesOf(repo));
  },

  release(repo, args) {
    settingsOf(repo);
    const files = args.map((arg) => repoFile(repo, arg));
    if (!files.length) stop(USAGE);
    const manifest = readJson(manifestPath(repo.root));
    for (const file of files)
      if (!fs.existsSync(join(repo.privateFolder, file))) stop(`${file} is not kept private.`);
    for (const file of files) {
      if (!fs.existsSync(join(repo.root, file)))
        write(join(repo.root, file), read(join(repo.privateFolder, file)));
      removeFile(repo.privateFolder, file);
      delete manifest[file];
    }
    writeJson(manifestPath(repo.root), manifest);
    syncAll(repo, worktreesOf(repo));
  },

  labels(repo, args) {
    settingsOf(repo);
    const path = join(repo.store, "labels.json");
    const issues = readJson(path);
    const [issue, ...options] = args;
    const show = (number) => {
      const { labels = [], assignee } = issues[number] ?? {};
      return `#${number}: ${labels.length ? labels.join(", ") : "no labels"}${assignee ? `, assigned to ${assignee}` : ""}`;
    };
    if (issue === undefined) {
      for (const number of Object.keys(issues)) console.log(show(number));
      if (!Object.keys(issues).length) console.log("No local labels yet.");
      return;
    }
    if (!/^\d+$/.test(issue)) stop(`\`${issue}\` is not an issue number.`);
    if (options.length) {
      const entry = issues[issue] ?? { labels: [], assignee: null };
      const labels = new Set(entry.labels);
      while (options.length) {
        const option = options.shift();
        if (option === "--unassign") {
          entry.assignee = null;
          continue;
        }
        const value = options.shift();
        if (!value || !["--add", "--remove", "--assign"].includes(option)) stop(USAGE);
        if (option === "--assign") entry.assignee = value;
        else
          for (const label of value.split(",").map((part) => part.trim()))
            if (option === "--add") labels.add(label);
            else labels.delete(label);
      }
      issues[issue] = { ...entry, labels: [...labels] };
      writeJson(path, issues);
    }
    console.log(show(issue));
  },

  status(repo) {
    const settings = settingsOf(repo);
    console.log(`${repo.key}\n  settings ${posix(repo.settingsPath)}`);
    for (const [key, value] of Object.entries(settings))
      console.log(`  ${key.padEnd(8)} ${value ?? "not on GitHub"}`);
    const manifest = readJson(manifestPath(repo.root));
    console.log(`Copied into ${posix(repo.root)}:`);
    for (const [file, base] of Object.entries(manifest)) {
      const current = read(join(repo.root, file));
      console.log(
        `  ${(current === undefined ? "missing" : hash(current) === base ? "same" : "edited").padEnd(8)} ${file}`,
      );
    }
    if (!Object.keys(manifest).length) console.log("  nothing");
  },

  remove(repo) {
    const roots = worktreesOf(repo).filter((root) => fs.existsSync(manifestPath(root)));
    const copies = roots.flatMap((root) =>
      Object.entries(readJson(manifestPath(root)))
        .map(([file, base]) => ({ root, file, base, current: read(join(root, file)) }))
        .filter(({ file, current }) => current !== undefined && !isTracked(root, file)),
    );
    const unsaved = copies.filter(
      ({ file, base, current }) => !isGenerated(file) && hash(current) !== base,
    );
    if (unsaved.length)
      stop(
        `Save or delete these edited files first. Nothing was removed.\n${unsaved.map(({ root, file }) => `  ${posix(join(root, file))}`).join("\n")}`,
      );
    for (const { root, file } of copies) removeFile(root, file);
    for (const root of roots) fs.rmSync(manifestPath(root));
    writeExclude(repo.root, []);
    console.log(
      `Removed ${copies.length} copies from ${roots.length} worktree(s). The originals are still in ${posix(repo.store)}.`,
    );
  },
};

const [command, ...args] = process.argv.slice(2);
try {
  if (!Object.hasOwn(commands, command ?? "")) stop(USAGE);
  commands[command](openRepo(process.cwd()), args);
} catch (error) {
  if (!(error instanceof Stop)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
