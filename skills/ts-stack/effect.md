# Effect Layer

`effect` in each package that uses it, `@effect/vitest` for tests, and `@effect/tsgo`, which adds Effect's diagnostics to `tsc`. An app that runs on Bun or Node directly also gets `@effect/platform-bun` or `@effect/platform-node`. Keep `effect` and every `@effect/*` package except `tsgo` on the same version.

This Layer needs Vitest. No sample services: an empty repo's starter function returns an `Effect`, and its test uses `it.effect`.

## The compiler patch

Add `@effect/tsgo` at the root, and patch after every install:

```json
"prepare": "effect-tsgo patch --typescript && lefthook install"
```

Drop `lefthook install` if the hook was not chosen. The patch supports specific TypeScript versions. When it stops with `UnsupportedTargetPackageVersionError`, the message lists them: hold TypeScript back to the newest one.

Patch TypeScript only. `--oxlint` reports the same mistakes a second time, and only through an extra plugin, while holding oxlint back whenever a new version comes out.

The patch replaces files in `node_modules` only, and leaves pnpm's shared store untouched.

## Configure

- **`tsconfig.effect.json`**: copy it from `files/` to the root. Packages that use Effect extend both files:

  ```json
  "extends": ["../../tsconfig.base.json", "../../tsconfig.effect.json"]
  ```

- **In a Next.js app**, `plugins` in the app's `tsconfig.json` would replace Effect's instead of adding to it. Put `{ "name": "next" }` first in the `plugins` of `tsconfig.effect.json`, and remove `plugins` from the app's file.
- **`.oxlintrc.json`**: add these rules:

  ```json
  "no-underscore-dangle": ["error", { "allow": ["_tag"] }],
  "vitest/no-standalone-expect": [
    "error",
    {
      "additionalTestBlockFunctions": ["it.effect", "it.live", "it.scoped", "it.scopedLive", "it.layer"]
    }
  ]
  ```

`tsc` reports a renamed diagnostic as `deprecatedRuleName`, and that alone makes `next build` fail. Rename it in `tsconfig.effect.json` when it appears.

## Extra defect to prove

`Effect.gen(function* () { return yield* Effect.succeed(1); })` in each package that extends `tsconfig.effect.json`: `typecheck` must report `effect(unnecessaryEffectGen)`.
