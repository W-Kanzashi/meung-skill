// Prints the version to pin for each package: the newest stable release that is at least a day old
// and not above npm's `latest` tag (nx, for one, has a bogus 9999.0.1 on the registry).
//
//   node versions.mjs typescript oxlint nx
//   node versions.mjs effect@4.1      newest release that starts with 4.1
//
// Peer ranges are printed so that conflicts can be checked before installing. An optional peer is
// printed only when it is one of the packages asked for.
const DAY = 24 * 60 * 60 * 1000;
const cutoff = Date.now() - DAY;

const parse = (version) => version.split(".").map(Number);
const compare = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

const split = (spec) => {
  const at = spec.indexOf("@", 1);
  return at === -1 ? [spec, ""] : [spec.slice(0, at), spec.slice(at + 1)];
};

const specs = process.argv.slice(2);
const asked = new Set(specs.map((spec) => split(spec)[0]));

const resolve = async (spec) => {
  const [name, prefix] = split(spec);
  const response = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2f")}`);
  if (!response.ok) throw new Error(`${name}: registry answered ${response.status}`);
  const { "dist-tags": tags, time, versions } = await response.json();
  const latest = tags.latest;
  const candidates = Object.keys(versions).filter(
    (version) =>
      /^\d+\.\d+\.\d+$/.test(version) &&
      !versions[version].deprecated &&
      Date.parse(time[version]) <= cutoff &&
      compare(version, latest.split("-")[0]) <= 0 &&
      (prefix === "" || version === prefix || version.startsWith(`${prefix}.`)),
  );
  const version = candidates.toSorted(compare).at(-1);
  if (version === undefined) throw new Error(`${spec}: no stable release older than a day`);
  const { peerDependencies = {}, peerDependenciesMeta = {} } = versions[version];
  const peers = Object.entries(peerDependencies)
    .filter(([peer]) => asked.has(peer) || !peerDependenciesMeta[peer]?.optional)
    .map(([peer, range]) => `${peer} ${range}`)
    .join(", ");
  const held = version === latest ? "" : `  (latest is ${latest})`;
  return `${name} ${version}${held}${peers === "" ? "" : `\n    peers: ${peers}`}`;
};

if (specs.length === 0) {
  console.error("Usage: node versions.mjs <package>[@<version prefix>] ...");
  process.exit(1);
}
const results = await Promise.allSettled(specs.map(resolve));
for (const result of results) {
  if (result.status === "fulfilled") console.log(result.value);
  else {
    console.error(`FAILED ${result.reason.message}`);
    process.exitCode = 1;
  }
}
