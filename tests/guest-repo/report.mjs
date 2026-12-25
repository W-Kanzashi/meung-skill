// Draws the scenario results as one self-contained HTML page. Theme variables come from T3 Code; elsewhere the fallbacks apply.
const escape = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char],
  );
const KINDS = {
  project: "project file",
  hidden: "yours, hidden from git",
  visible: "visible as a change",
};

const STYLE = `
:root { color-scheme: light dark; }
.gr { --line: var(--border, light-dark(#dcdfe4, #34383f)); --soft: var(--muted-foreground, light-dark(#5d6570, #9aa2ad)); --panel: var(--card, light-dark(#f6f7f9, #1b1e23));
  --yours: var(--info, light-dark(#1f6feb, #6cb0ff)); --warn: var(--warning, light-dark(#a15c00, #e8a33d)); --good: var(--success, light-dark(#1a7f43, #4cc27a)); --bad: var(--destructive, light-dark(#c62828, #ff7b72));
  --mono: var(--font-mono, ui-monospace, Consolas, monospace); font: 14px/1.5 var(--font-sans, system-ui, sans-serif); max-width: 1000px; margin: 0 auto; }
.gr h2 { font-size: 13px; font-weight: 600; color: var(--soft); margin: 36px 0 4px; }
.gr h3 { font-size: 16px; line-height: 1.35; margin: 0; text-wrap: balance; }
.gr p { margin: 0; }
.gr code, .gr pre { font-family: var(--mono); font-size: 12px; }
.gr .key { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 13px; color: var(--soft); }
.gr .tally { font-size: 20px; font-weight: 600; margin-bottom: 6px; }
.gr article { border-top: 1px solid var(--line); padding: 18px 0 22px; display: grid; grid-template-columns: 28px minmax(0, 1fr); column-gap: 10px; }
.gr .number { color: var(--soft); font-variant-numeric: tabular-nums; line-height: 22px; }
.gr .head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.gr .verdict { font-size: 12px; font-weight: 600; white-space: nowrap; }
.gr .pass { color: var(--good); } .gr .fail { color: var(--bad); }
.gr .expect { margin: 2px 0 12px; }
.gr .steps { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 3px; }
.gr .steps li { display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: 8px; }
.gr .who { color: var(--soft); font-size: 13px; }
.gr .steps code { overflow-wrap: anywhere; }
.gr .refused { color: var(--warn); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; }
.gr .views { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr)); gap: 10px; }
.gr .view { background: var(--panel); border-radius: var(--radius, 8px); padding: 12px 14px; }
.gr .view h4 { font-size: 13px; margin: 0 0 6px; }
.gr .files { list-style: none; margin: 0 0 10px; padding: 0; font-family: var(--mono); font-size: 12px; line-height: 1.7; }
.gr .files li { overflow-wrap: anywhere; }
.gr .mark { display: inline-block; width: 9px; height: 9px; margin-right: 7px; border-radius: 2px; border: 1.5px solid var(--soft); box-sizing: border-box; }
.gr .hidden .mark, .gr .mark.hidden { background: var(--yours); border-color: var(--yours); }
.gr .visible .mark, .gr .mark.visible { background: var(--warn); border-color: var(--warn); border-radius: 50%; }
.gr .hidden { color: var(--yours); } .gr .files .visible { color: var(--warn); }
.gr .key span.hidden, .gr .key span.visible { color: inherit; }
.gr dl { margin: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2px 10px; font-size: 13px; }
.gr dt { white-space: nowrap; color: var(--soft); } .gr dd { margin: 0; overflow-wrap: anywhere; }
.gr .changed { color: var(--warn); white-space: pre-wrap; }
.gr .issue { margin-top: 10px; background: var(--panel); border-radius: var(--radius, 8px); padding: 10px 14px; font-size: 13px; }
.gr .checks { list-style: none; margin: 12px 0 0; padding: 0; font-size: 13px; }
.gr details { margin-top: 10px; font-size: 13px; }
.gr summary { cursor: pointer; }
.gr pre { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--panel); border-radius: var(--radius, 8px); padding: 12px 14px; margin: 8px 0 0; }
@media (max-width: 520px) { .gr article { grid-template-columns: minmax(0, 1fr); } .gr .number { display: none; } .gr .steps li { grid-template-columns: minmax(0, 1fr); gap: 0; } }
`;

const drawView = ({ name, files, status, loads }) => `
<div class="view">
  <h4>${escape(name)}</h4>
  <ul class="files">${files.map(({ path, kind }) => `<li class="${kind}"><span class="mark" title="${KINDS[kind]}"></span>${escape(path)}</li>`).join("")}</ul>
  <dl>
    <dt>git status</dt><dd>${status ? `<code class="changed">${escape(status)}</code>` : "nothing to commit"}</dd>
    <dt>Claude loads</dt><dd>${loads.map(escape).join(", then ")}</dd>
  </dl>
</div>`;

const drawScenario = ({
  number,
  title,
  expect,
  steps,
  views,
  checks,
  issues,
  notes,
  labels,
  pass,
}) => `
<article>
  <span class="number">${number}</span>
  <div>
    <div class="head"><h3>${escape(title)}</h3><span class="verdict ${pass ? "pass" : "fail"}">${pass ? "✓ Works" : "✕ Fails"}</span></div>
    <p class="expect">${escape(expect)}</p>
    <ul class="steps">${steps
      .map(
        ({ who, text, place = "", ok, output }) =>
          `<li><span class="who">${escape(who)}</span><span>${who === "script" || /^(git|gh) /.test(text) ? `<code>${escape(text)}</code>` : escape(text)}${escape(place)}${ok ? "" : `<br><span class="refused">Refused: ${escape(output)}</span>`}</span></li>`,
      )
      .join("")}</ul>
    <div class="views">${views.map(drawView).join("")}</div>
    ${issues.map(({ repo, title: name, label }) => `<div class="issue"><strong>On GitHub</strong> (simulated), in ${escape(repo)}: “${escape(name)}”, ${label ? `label <code>${escape(label)}</code>` : "no label"}</div>`).join("")}
    ${labels ? `<div class="issue"><strong>On your machine only</strong>: <code>${escape(labels)}</code></div>` : ""}
    <ul class="checks">${checks.map((check) => `<li><span class="${check.pass ? "pass" : "fail"}">${check.pass ? "✓" : "✕"}</span> ${escape(check.text)}</li>`).join("")}</ul>
    ${notes.map(({ title: name, text }) => `<details><summary>${escape(name)}</summary><pre>${escape(text)}</pre></details>`).join("")}
  </div>
</article>`;

export const renderReport = (results) => {
  const passed = results.filter(({ pass }) => pass).length;
  const body = results
    .map(
      (result) =>
        `${result.group ? `<h2>${escape(result.group)}</h2>` : ""}${drawScenario(result)}`,
    )
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>guest-repo scenarios</title><style>${STYLE}</style></head>
<body><main class="gr">
<p class="tally">${passed} of ${results.length} situations work as agreed</p>
<div class="key">${Object.entries(KINDS)
    .map(([kind, text]) => `<span><span class="mark ${kind}"></span>${text}</span>`)
    .join("")}</div>
${body}
</main></body></html>
`;
};
