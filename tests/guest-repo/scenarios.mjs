// Shows what guest-repo does in each situation, on throwaway repos and with a fake GitHub.
// Usage: node tests/guest-repo/scenarios.mjs [--claude] [--out report.html]
//   --claude  also start real Claude Code sessions for scenarios 1 and 2 (uses your quota)
import { execFile } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { renderReport } from "./report.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = resolve(HERE, "../../skills/guest-repo/guest-repo.mjs");
const { claude: useClaude, out } = parseArgs({
  options: {
    claude: { type: "boolean", default: false },
    out: { type: "string", default: join(tmpdir(), "guest-repo-scenarios.html") },
  },
}).values;
const sandbox = realpathSync.native(mkdtempSync(join(tmpdir(), "guest-repo-scenarios-")));

const run = (file, args, options) =>
  new Promise((done) => {
    const child = execFile(file, args, { encoding: "utf8", ...options }, (error, stdout, stderr) =>
      done({ ok: !error, text: `${stdout}${stderr}`.trim() }),
    );
    child.stdin.end();
  });

const PROJECT = "acme/rocket";
const github = (permission) => ({
  "acme/rocket": {
    nameWithOwner: "acme/rocket",
    isFork: false,
    parent: null,
    viewerPermission: permission,
  },
  "me/rocket": {
    nameWithOwner: "me/rocket",
    isFork: true,
    parent: { name: "rocket", owner: { login: "acme" } },
    viewerPermission: "ADMIN",
  },
});

/** One scenario's throwaway repo, local folder and fake GitHub, plus everything the report shows about it. */
class Stage {
  steps = [];
  views = [];
  checks = [];
  issues = [];
  notes = [];

  constructor(id) {
    this.folder = join(sandbox, String(id).padStart(2, "0"));
    this.home = join(this.folder, "meung-skill");
    this.repo = join(this.folder, "rocket");
    this.log = join(this.folder, "issues.log");
  }

  async build({
    files = { "AGENTS.md": "The default port is 7341.\n" },
    origin = PROJECT,
    permission = "READ",
    docs,
    setUp = true,
  } = {}) {
    this.env = {
      ...process.env,
      MEUNG_SKILL_HOME: this.home,
      GUEST_REPO_GH: join(HERE, "fake-gh.mjs"),
      FAKE_GH: JSON.stringify(github(permission)),
      FAKE_GH_LOG: this.log,
    };
    mkdirSync(this.repo, { recursive: true });
    await this.git("init", "-q", "-b", "main");
    await this.git("remote", "add", "origin", `https://github.com/${origin}.git`);
    this.write("src/app.js", "// the project's code\n");
    for (const [file, text] of Object.entries(files)) this.write(file, text);
    await this.commit("Project files");
    this.profile("instructions.md", "Ask me when you are not sure.\n");
    this.profile("orchestrate.md", "# Orchestrate\n\nOrchestration review chain: GPT, Claude\n");
    if (!setUp) return;
    await this.guest("init");
    if (docs) await this.guest("set", `docs=${docs}`);
    await this.guest("sync");
    // Every scenario starts this way, so the report needs one line for it.
    this.steps = [
      {
        who: "you",
        text: `run /guest-repo${docs ? `, and choose to ${docs === "commit" ? "commit domain docs" : "keep domain docs private"}` : ""}`,
        ok: true,
        output: "",
      },
    ];
  }

  write = (file, text, root = this.repo) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };
  profile = (file, text) => this.write(join("profile", file), text, this.home);
  read = (file, root = this.repo) =>
    existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : undefined;
  saved = (file) => this.read(join("repos/github.com/acme/rocket/private", file), this.home);

  gitIn = async (root, ...args) => {
    const result = await run(
      "git",
      [
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.com",
        "-c",
        "core.autocrlf=false",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      { cwd: root, env: this.env },
    );
    if (!result.ok) throw new Error(`git ${args.join(" ")}: ${result.text}`);
    return result.text;
  };
  git = (...args) => this.gitIn(this.repo, ...args);
  commit = async (message, root = this.repo) => {
    await this.gitIn(root, "add", "-A");
    await this.gitIn(root, "commit", "-q", "-m", message);
  };

  /** Runs the real script. The report lists the call. */
  guestIn = async (root, ...args) => {
    const result = await run(process.execPath, [SCRIPT, ...args], { cwd: root, env: this.env });
    const place = root === this.repo ? "" : ` (in ${this.shorten(root)})`;
    const reason =
      this.shorten(result.text).match(/^ {2}stopped {2}(.+)$/m)?.[1] ?? this.shorten(result.text);
    this.steps.push({
      who: "script",
      text: `guest-repo ${args.join(" ")}`,
      place,
      ok: result.ok,
      output: result.ok ? "" : reason,
    });
    return result;
  };
  guest = (...args) => this.guestIn(this.repo, ...args);
  shorten = (text) => {
    const [folder, home] = [this.folder, this.home].map((path) => path.replaceAll("\\", "/"));
    return text
      .replaceAll("\\", "/")
      .replaceAll(home, "~/.meung-skill")
      .replaceAll(`${folder}/`, "");
  };

  /** Something you, the agent or another contributor does. */
  act = (who, text) => this.steps.push({ who, text, ok: true, output: "" });

  worktree = async (name) => {
    const path = join(this.folder, name);
    await this.git("worktree", "add", "-q", "-b", name, path);
    return path;
  };

  /** Posts an issue with the exact command the copied instructions give the agent. */
  postIssue = async (title, label) => {
    const line = this.read(".agents/issue-tracker.md").match(/^gh (issue create .+)$/m)[1];
    const values = [title, "Details", label];
    const args = [...line.matchAll(/"[^"]*"|\S+/g)].map(([part]) =>
      part === '"..."' ? values.shift() : part,
    );
    const result = await run(process.execPath, [join(HERE, "fake-gh.mjs"), ...args], {
      cwd: this.repo,
      env: this.env,
    });
    this.steps.push({
      who: "agent",
      text: `gh ${args.join(" ")}`,
      ok: result.ok,
      output: result.ok ? "" : result.text,
    });
    this.issues = (this.read("issues.log", this.folder) ?? "")
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((entry) => JSON.parse(entry));
  };

  status = (root = this.repo) => this.gitIn(root, "status", "--porcelain", "--untracked-files=all");

  /** What Claude Code loads at the start, by the rules measured on 2.1.358. */
  claudeLoads = (root = this.repo) => {
    const local = this.read("CLAUDE.local.md", root);
    const project = ["CLAUDE.md", "AGENTS.md"].filter(
      (file) => this.read(file, root) !== undefined,
    );
    const loaded = project.includes("CLAUDE.md")
      ? ["CLAUDE.md"]
      : local === undefined || /^@AGENTS\.md$/m.test(local)
        ? project
        : [];
    return local === undefined ? loaded : [...loaded, "CLAUDE.local.md"];
  };

  /** Adds a picture of one worktree to the report. */
  look = async (name, root = this.repo) => {
    const list = async (...args) =>
      (await this.gitIn(root, "ls-files", ...args)).split("\n").filter(Boolean);
    const [tracked, hidden, untracked, status] = await Promise.all([
      list(),
      list("-o", "-i", "--exclude-standard"),
      list("-o", "--exclude-standard"),
      this.status(root),
    ]);
    const changed = new Set(
      status
        .split("\n")
        .filter(Boolean)
        .map((line) => line.slice(3)),
    );
    const files = [
      ...tracked.map((path) => ({ path, kind: changed.has(path) ? "visible" : "project" })),
      ...hidden.map((path) => ({ path, kind: "hidden" })),
      ...untracked.map((path) => ({ path, kind: "visible" })),
    ].toSorted((a, b) => a.path.localeCompare(b.path));
    this.views.push({ name, files, status, loads: this.claudeLoads(root) });
  };

  check = (text, pass) => this.checks.push({ text, pass: Boolean(pass) });
  note = (title, text) => this.notes.push({ title, text });
}

const MINE = ["CLAUDE.local.md", ".agents/issue-tracker.md", ".agents/orchestrate.md"];
const TERMS = "# Rocket\n\n**Booster**: The first stage.\n";

const scenarios = [
  {
    group: "Setting up",
    title: "The repo has only AGENTS.md",
    expect: "Claude gets the project's instructions and yours.",
    async play(s) {
      await s.build();
      await s.look("Your checkout");
      s.check("Claude loads AGENTS.md", s.claudeLoads().includes("AGENTS.md"));
      s.check(
        "Claude loads your instructions",
        s.read("CLAUDE.local.md")?.includes("Ask me when you are not sure."),
      );
      s.note("What Claude reads from you: CLAUDE.local.md", s.shorten(s.read("CLAUDE.local.md")));
      s.realClaude = [s.repo];
    },
  },
  {
    title: "The repo has CLAUDE.md, or no instructions at all",
    expect: "Your instructions are added to whatever exists.",
    async play(s) {
      await s.build({ files: { "CLAUDE.md": "The default port is 7341.\n" } });
      await s.look("Repo with CLAUDE.md");
      s.check(
        "CLAUDE.md still loads, with yours after it",
        s.claudeLoads().join() === "CLAUDE.md,CLAUDE.local.md",
      );
      s.check(
        "CLAUDE.md itself is unchanged",
        s.read("CLAUDE.md") === "The default port is 7341.\n",
      );
      const withClaudeMd = s.repo;
      s.repo = join(s.folder, "bare");
      await s.build({ files: {} });
      await s.look("Repo with neither file");
      s.check("With neither file, only yours loads", s.claudeLoads().join() === "CLAUDE.local.md");
      s.realClaude = [withClaudeMd];
    },
  },
  {
    title: "You look at git after setup",
    expect: "git shows nothing new, so nothing can be committed by accident.",
    async play(s) {
      await s.build();
      s.act("you", "git add --all");
      await s.git("add", "--all");
      await s.look("Your checkout");
      s.check("git status is empty, even after git add --all", (await s.status()) === "");
      s.check(
        "All three of your files are there",
        MINE.every((file) => s.read(file)),
      );
      s.check("The project's .gitignore was not touched", s.read(".gitignore") === undefined);
    },
  },
  {
    title: "A new worktree is created",
    expect: "Your files are there too.",
    async play(s) {
      await s.build();
      s.act("T3 Code", "creates a worktree, then runs the script in it");
      const second = await s.worktree("new-thread");
      await s.guestIn(second, "sync");
      await s.look("New worktree", second);
      s.check(
        "All three of your files are there",
        MINE.every((file) => s.read(file, second)),
      );
      s.check("git status is empty there", (await s.status(second)) === "");
    },
  },
  {
    title: "The project already tracks a file the script would copy",
    expect: "The script stops and changes nothing.",
    async play(s) {
      await s.build({
        files: {
          "AGENTS.md": "The default port is 7341.\n",
          ".agents/orchestrate.md": "The project's own file.\n",
        },
        setUp: false,
      });
      await s.guest("init");
      const result = await s.guest("sync");
      await s.look("Your checkout");
      s.check("The script reports a stop", !result.ok || /stopped/.test(result.text));
      s.check(
        "The project's file is unchanged",
        s.read(".agents/orchestrate.md") === "The project's own file.\n",
      );
      s.check("None of your files were copied", s.read("CLAUDE.local.md") === undefined);
    },
  },
  {
    title: "You already have a CLAUDE.local.md of your own",
    expect: "The script stops and leaves it alone.",
    async play(s) {
      await s.build({ setUp: false });
      s.write("CLAUDE.local.md", "My older notes.\n");
      await s.guest("init");
      const result = await s.guest("sync");
      await s.look("Your checkout");
      s.check("The script reports a stop", !result.ok);
      s.check("Your file is unchanged", s.read("CLAUDE.local.md") === "My older notes.\n");
      s.check("Nothing else was copied", !existsSync(join(s.repo, ".agents")));
    },
  },
  {
    group: "Glossary and ADRs",
    title: "New glossary, and you choose to commit it",
    expect: "It is a normal project file that you can commit.",
    async play(s) {
      await s.build({ docs: "commit" });
      s.act("agent", "writes GLOSSARY.md");
      s.write("GLOSSARY.md", TERMS);
      await s.look("Your checkout");
      s.check("git shows GLOSSARY.md as a new file", (await s.status()) === "?? GLOSSARY.md");
      s.check(
        "Claude is told to commit it",
        s.read("CLAUDE.local.md").includes("I chose to **commit** them"),
      );
    },
  },
  {
    title: "New glossary and ADR, and you keep them private",
    expect: "Hidden from git, saved locally, copied to your other worktrees.",
    async play(s) {
      await s.build({ docs: "private" });
      const second = await s.worktree("other-thread");
      await s.guestIn(second, "sync");
      s.act("agent", "writes GLOSSARY.md and docs/adr/0001-fuel.md");
      s.write("GLOSSARY.md", TERMS);
      s.write("docs/adr/0001-fuel.md", "# Use liquid fuel\n");
      await s.guest("save", "GLOSSARY.md", "docs/adr/0001-fuel.md");
      await s.look("Where the agent wrote them");
      await s.look("Your other worktree", second);
      s.check("git status is empty in both", (await s.status()) + (await s.status(second)) === "");
      s.check(
        "Both files reached the other worktree",
        s.read("GLOSSARY.md", second) === TERMS && s.read("docs/adr/0001-fuel.md", second),
      );
      s.check(
        "Both are safe in ~/.meung-skill",
        s.saved("GLOSSARY.md") === TERMS && s.saved("docs/adr/0001-fuel.md"),
      );
    },
  },
  {
    title: "The project has a GLOSSARY.md, and you keep yours private",
    expect: "Theirs stays as it is. Your additions go in GLOSSARY.local.md.",
    async play(s) {
      await s.build({
        files: { "AGENTS.md": "The default port is 7341.\n", "GLOSSARY.md": TERMS },
        docs: "private",
      });
      const refused = await s.guest("save", "GLOSSARY.md");
      s.act("agent", "writes GLOSSARY.local.md instead");
      s.write("GLOSSARY.local.md", "**Payload**: What the rocket carries.\n");
      await s.guest("save", "GLOSSARY.local.md");
      await s.look("Your checkout");
      s.check("Saving their GLOSSARY.md is refused", !refused.ok);
      s.check("Their GLOSSARY.md is unchanged", s.read("GLOSSARY.md") === TERMS);
      s.check("git status is empty", (await s.status()) === "");
      s.check(
        "Claude is told to read both",
        s.read("CLAUDE.local.md").includes("`GLOSSARY.local.md` too"),
      );
    },
  },
  {
    title: "Two worktrees change the same private file",
    expect: "The script stops, and nothing is lost until the agent merges them.",
    async play(s) {
      await s.build({ docs: "private" });
      s.write("GLOSSARY.md", TERMS);
      await s.guest("save", "GLOSSARY.md");
      const second = await s.worktree("other-thread");
      await s.guestIn(second, "sync");
      const [first, other] = [
        `${TERMS}\n**Payload**: The cargo.\n`,
        `${TERMS}\n**Orbit**: The path.\n`,
      ];
      s.act("agent", "adds Payload here, while another agent adds Orbit in the other worktree");
      s.write("GLOSSARY.md", first);
      s.write("GLOSSARY.md", other, second);
      await s.guest("save", "GLOSSARY.md");
      const refused = await s.guestIn(second, "save", "GLOSSARY.md");
      s.check("The second save is refused", !refused.ok);
      s.check(
        "Both versions still exist",
        s.saved("GLOSSARY.md") === first && s.read("GLOSSARY.md", second) === other,
      );
      s.act("agent", "merges the two versions");
      const merged = `${first}\n**Orbit**: The path.\n`;
      s.write("GLOSSARY.md", merged, second);
      await s.guestIn(second, "save", "--merged", "GLOSSARY.md");
      await s.look("First worktree");
      await s.look("Second worktree", second);
      s.check(
        "Both worktrees end with both terms",
        s.read("GLOSSARY.md") === merged && s.read("GLOSSARY.md", second) === merged,
      );
    },
  },
  {
    title: "The project later adds a file you kept private",
    expect: "Theirs is used. Yours is safe in ~/.meung-skill.",
    async play(s) {
      await s.build({ docs: "private" });
      s.write("GLOSSARY.md", TERMS);
      await s.guest("save", "GLOSSARY.md");
      const theirs = "# The project's own glossary\n";
      const maintainer = await s.worktree("upstream");
      s.write("GLOSSARY.md", theirs, maintainer);
      // The stand-in maintainer shares your clone, so also your exclude list. A real one does not.
      await s.gitIn(maintainer, "add", "--force", "GLOSSARY.md");
      await s.gitIn(maintainer, "commit", "-q", "-m", "Add glossary");
      await s.git("worktree", "remove", "--force", maintainer);
      s.act("maintainer", "adds a GLOSSARY.md to the project");
      s.act("you", "git merge upstream");
      await s.git("merge", "-q", "upstream");
      const result = await s.guest("sync");
      await s.look("Your checkout");
      s.check("The project's version is in place", s.read("GLOSSARY.md") === theirs);
      s.check("Your version is still in ~/.meung-skill", s.saved("GLOSSARY.md") === TERMS);
      s.check("The script tells you so", result.text.includes("the project now has its own"));
      s.check("git status is empty", (await s.status()) === "");
    },
  },
  {
    title: "You decide to commit a private file after all",
    expect: "It becomes a normal new file here, and leaves your other worktrees.",
    async play(s) {
      await s.build({ docs: "private" });
      s.write("GLOSSARY.md", TERMS);
      await s.guest("save", "GLOSSARY.md");
      const second = await s.worktree("other-thread");
      await s.guestIn(second, "sync");
      await s.guest("release", "GLOSSARY.md");
      await s.look("Your checkout");
      await s.look("Your other worktree", second);
      s.check("git shows it here as a new file", (await s.status()) === "?? GLOSSARY.md");
      s.check(
        "The copy in the other worktree is gone",
        s.read("GLOSSARY.md", second) === undefined,
      );
    },
  },
  {
    group: "Issues and labels",
    title: "/to-tickets with read-only access",
    expect: "The issue is posted without labels. The label stays on your machine.",
    async play(s) {
      await s.build({ permission: "READ" });
      s.act(
        "agent",
        "shows you the issue and waits for your yes (an instruction, not tested here)",
      );
      await s.postIssue("Add a launch countdown");
      await s.guest("labels", "12", "--add", "ready-for-agent");
      s.labels = (await s.guest("labels")).text;
      await s.look("Your checkout");
      s.check(
        "The issue was posted without a label",
        s.issues.length === 1 && s.issues[0].label === null,
      );
      s.check("The label is saved locally", s.labels === "#12: ready-for-agent");
      s.check(
        "Claude is told to preview first",
        s.read(".agents/issue-tracker.md").includes("post once I agree"),
      );
      s.note(
        "What Claude reads about issues: .agents/issue-tracker.md",
        s.shorten(s.read(".agents/issue-tracker.md")),
      );
    },
  },
  {
    title: "/to-tickets where you may set labels",
    expect: "The issue is posted with a real label.",
    async play(s) {
      await s.build({ permission: "TRIAGE" });
      s.act(
        "agent",
        "shows you the issue and waits for your yes (an instruction, not tested here)",
      );
      await s.postIssue("Add a launch countdown", "ready-for-agent");
      await s.look("Your checkout");
      s.check("The issue has its label on GitHub", s.issues[0]?.label === "ready-for-agent");
      s.check(
        "Claude is not told about local labels",
        !s.read(".agents/issue-tracker.md").includes("are local"),
      );
    },
  },
  {
    title: "Your origin is a fork",
    expect: "Issues go to the original project.",
    async play(s) {
      await s.build({ origin: "me/rocket" });
      await s.postIssue("Add a launch countdown");
      await s.look("Your checkout");
      s.check("The issue went to acme/rocket, not me/rocket", s.issues[0]?.repo === PROJECT);
    },
  },
  {
    group: "Changing and removing",
    title: "You change your profile and run the script again",
    expect: "Every worktree gets the new version.",
    async play(s) {
      await s.build();
      const second = await s.worktree("other-thread");
      await s.guestIn(second, "sync");
      s.act("you", "change your instructions in ~/.meung-skill/profile");
      s.profile("instructions.md", "Always answer in French.\n");
      await s.guest("sync", "--all");
      await s.look("Your checkout");
      await s.look("Your other worktree", second);
      const texts = [s.read("CLAUDE.local.md"), s.read("CLAUDE.local.md", second)];
      s.check(
        "Both worktrees have the new instructions",
        texts.every((text) => text.includes("Always answer in French.")),
      );
      s.check(
        "The old ones are gone",
        texts.every((text) => !text.includes("Ask me when you are not sure.")),
      );
    },
  },
  {
    title: "You remove the setup",
    expect: "The repo is as if you had never set it up. Your originals are kept.",
    async play(s) {
      await s.build({ docs: "private", setUp: false });
      const exclude = join(s.repo, ".git/info/exclude");
      const before = readFileSync(exclude, "utf8");
      await s.guest("init");
      await s.guest("sync");
      s.write("GLOSSARY.md", TERMS);
      await s.guest("save", "GLOSSARY.md");
      const second = await s.worktree("other-thread");
      await s.guestIn(second, "sync");
      await s.guest("remove");
      await s.look("Your checkout");
      await s.look("Your other worktree", second);
      const left = [s.repo, second].flatMap((root) =>
        [...MINE, "GLOSSARY.md", ".agents"].filter((file) => existsSync(join(root, file))),
      );
      s.check("No copies are left in either worktree", left.length === 0);
      s.check(".git/info/exclude is back to what it was", readFileSync(exclude, "utf8") === before);
      s.check("Your glossary is still in ~/.meung-skill", s.saved("GLOSSARY.md") === TERMS);
      s.note(
        "Not covered here",
        "Removing the T3 Code script is a step the skill gives the agent. This runner does not touch T3 Code.",
      );
    },
  },
];

const askClaude = async (root) => {
  const question =
    'From the project instructions you were given, answer in one line: what is the default port, and what should you do when you are not sure? Write "unknown" for anything not stated.';
  const { text } = await run("claude", ["-p", question, "--model", "haiku", "--tools", ""], {
    cwd: root,
    timeout: 90_000,
  });
  return { text, pass: /7341/.test(text) && /\bask/i.test(text) };
};

const playOne = async (scenario, index) => {
  const stage = new Stage(index + 1);
  try {
    await scenario.play(stage);
    if (useClaude) {
      for (const root of stage.realClaude ?? []) {
        const { text, pass } = await askClaude(root);
        stage.check(
          `A real Claude session knows the project's port and your instruction. It said: “${text}”`,
          pass,
        );
      }
    }
  } catch (error) {
    stage.check(`The scenario crashed: ${error.message}`, false);
  }
  const { steps, views, checks, issues, notes, labels } = stage;
  return {
    number: index + 1,
    group: scenario.group,
    title: scenario.title,
    expect: scenario.expect,
    steps,
    views,
    checks,
    issues,
    notes,
    labels,
    pass: checks.length > 0 && checks.every(({ pass }) => pass),
  };
};

// A few at a time: each scenario starts dozens of git processes.
const results = [];
const queue = scenarios.entries();
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (const [index, scenario] of queue) results[index] = await playOne(scenario, index);
  }),
);
rmSync(sandbox, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

for (const { number, title, pass, checks } of results) {
  console.log(`${pass ? "PASS" : "FAIL"}  ${String(number).padStart(2)}  ${title}`);
  for (const check of checks) if (!check.pass) console.log(`          failed: ${check.text}`);
}
const failed = results.filter(({ pass }) => !pass).length;
writeFileSync(out, renderReport(results));
console.log(
  `\n${results.length - failed} of ${results.length} scenarios pass. Report: ${resolve(out)}`,
);
process.exitCode = failed ? 1 : 0;
