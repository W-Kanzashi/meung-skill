# Look up Stack versions at run time

`ts-stack` holds no version numbers. On each run it picks the newest stable releases that are at least a day old and work together, then pins them exactly in the Adopting repo. Stored versions would be out of date within weeks, and every update would be a change to this package.

The cost is that two runs can give different versions, and that a new release can break the Stack before this package knows. The skill covers that by proving the result: `check` must fail on deliberate defects before a run counts as done.
