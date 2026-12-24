# Use TypeScript 7.1 with Nx, outside Nx's supported range

The Stack uses TypeScript 7 everywhere, including with the Nx Layer. As of December 2026, Nx supports TypeScript only below 7.1, and its npm packages declare support for 5 and 6. We accept that because Nx is used only to run and cache scripts, each of which calls `tsc` itself, and that works on 7.1. On pnpm the skill overrides the peer range.

## Considered Options

- **Nx's own setup for TypeScript 7**: 7.0 for `tsc`, with 6 installed beside it for tools that need the compiler's API. Supported, but it means two TypeScript versions and staying below 7.1.
- **TypeScript 6 in Nx repos**: gives up the faster compiler, and makes the Stack differ between repos.

## Consequences

Nx's plugins and generators stay out of the Stack until Nx supports the TypeScript version it uses.
