// Prints how much of each provider's usage limits is spent, from T3 Code's local cache.
// Usage: node quota.mjs <providerInstanceId>...
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const now = Date.now();

for (const provider of process.argv.slice(2)) {
  let limits;
  try {
    limits = JSON.parse(
      readFileSync(join(homedir(), ".t3", "caches", `${provider}.json`), "utf8"),
    ).usageLimits;
  } catch {
    // No cache file for this provider: reported below.
  }

  if (!limits?.windows?.length) {
    console.log(`${provider}: no quota data`);
    continue;
  }

  console.log(`${provider} (checked ${limits.checkedAt ?? "at an unknown time"})`);
  for (const { id, label, usedPercent, resetsAt, providerIds } of limits.windows) {
    // Past its reset time, a reading says nothing about the current window.
    const isStale = resetsAt && Date.parse(resetsAt) <= now;
    const used =
      isStale || typeof usedPercent !== "number"
        ? "unknown"
        : `${Math.floor(usedPercent * 10) / 10}% used`;
    const reset = resetsAt && !isStale ? `, resets ${resetsAt}` : "";
    const scope = providerIds?.length ? `, only for ${providerIds.join(", ")}` : "";
    console.log(`  ${id} "${label}": ${used}${reset}${scope}`);
  }
}
