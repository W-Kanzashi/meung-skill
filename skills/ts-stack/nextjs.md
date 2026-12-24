# Next.js Layer

App Router, Tailwind, Varlock's integration, and shadcn in the `base-lyra` style. In a repo that already has a Next.js app, skip the generators and apply only the configuration.

Ask for these along with the questions in step 2: shadcn's **base colour** (neutral, stone, zinc, mauve, olive, mist or taupe) and **icon set** (lucide or phosphor).

## Generate

```sh
npx create-next-app@<version> <dir> --ts --app --tailwind --import-alias "@/*" --use-<pm> --skip-install --disable-git --yes
```

`<dir>` is `apps/web` with Nx (create `apps/` first, or the generator calls the path not writable), otherwise `.` before any other file is written. Then:

- Remove `eslint`, `eslint-config-next`, `eslint.config.mjs` and the `lint` script from the app.
- With Nx, delete the app's `.gitignore`, `pnpm-workspace.yaml` and `packageManager`: the root owns them, and a nested workspace file detaches the app from the repo. Move its `allowBuilds` entries to the root, except those for packages that left with ESLint (`unrs-resolver`).
- With Bun, delete `ignoreScripts` and `trustedDependencies` from the app's `package.json`: the build works without those install scripts.
- Pin the versions, which the generator leaves as ranges, some of them old majors.
- Add `.next/`, `out/` and `next-env.d.ts` to the root `.gitignore`.

## Configure

- **`tsconfig.json`**: copy `files/tsconfig.next.json`. Without Nx, extend `./tsconfig.base.json`. With Effect, `extends` and `plugins` both change: see [`effect.md`](effect.md).
- **Scripts**: `dev`, `build` and `start` as generated, and `typecheck` becomes `next typegen && tsc -p .`.
- **Varlock**: add `varlock` and `@varlock/nextjs-integration`, and wrap the config. Next.js loads env through the integration, so its scripts do not use `varlock run`.

  ```ts
  import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";

  export default varlockNextConfigPlugin()(nextConfig);
  ```

  Override `@next/env` with `npm:@varlock/nextjs-integration@<version>` at the workspace root: `overrides` in `package.json` for Bun, `overrides` in `pnpm-workspace.yaml` for pnpm. `next build` prints `loaded by varlock` when it works.

- **Workspace packages**: list each one the app imports in `transpilePackages`, since they ship TypeScript source.
- **`.oxlintrc.json`**: add the plugins `react`, `jsx-a11y` and `nextjs`, then:

  ```json
  "settings": { "next": { "rootDir": ["apps/web/"] } },
  "rules": {
    "react/react-in-jsx-scope": "off",
    "import/no-unassigned-import": ["error", { "allow": ["**/*.css"] }]
  },
  "ignorePatterns": ["**/.next/", "**/out/", "**/next-env.d.ts"],
  "overrides": [
    {
      "files": ["**/components/ui/**"],
      "rules": { "jsx-a11y/label-has-associated-control": "off" }
    }
  ]
  ```

  `settings` is only needed with Nx. The override is for shadcn's `Label`, which gets its control from the caller; it applies once components are added.

- **`vitest.config.ts`** in the app, so that tests resolve `@/`. An empty repo also gets one test that uses it, for `cn` in `lib/utils.ts`:

  ```ts
  import { defineConfig } from "vitest/config";

  export default defineConfig({
    resolve: { tsconfigPaths: true },
  });
  ```

The generated starter page may use props that are already deprecated, which `lint` reports. Fix them.

## shadcn

Add `shadcn` to the app and install, so that a failing install does not hide behind shadcn's own error. Then, in the app's folder:

```sh
<pm exec> shadcn init --base base --preset lyra --yes
<pm exec> shadcn migrate base-color --from neutral --to <colour> --yes
<pm exec> shadcn migrate icons --from phosphor --to lucide --yes
```

If `init` fails, delete the `components.json` it leaves behind before trying again. Skip a migration when the preset's own choice (neutral, phosphor) is the one wanted. Check `components.json` afterwards for `base-lyra`, the colour and the icon set. After moving to lucide, remove `@phosphor-icons/react`, which the migration leaves behind. shadcn adds dependencies as ranges: pin them.
