# Plan: migrate from Flow to TypeScript

## Goal

Replace Flow with TypeScript, one package per PR, and generate the published `.d.ts` from source
instead of maintaining it by hand.
Done when `flow-bin`, `.flowconfig`, `flow-typed/` and every Flow lint/babel plugin are gone,
every package's types come from `tsc`, and the existing type tests (`types/index.test-d.ts(x)`) still pass.

**Why**: Flow types are internal only. Users get the 23 hand-written `types/index.d.ts` files (~950 lines),
so every API change is typed twice and nothing checks that the two agree.
Agents write TypeScript more reliably than Flow, and a type checker is still worth keeping as a guardrail for agent-made changes.

## Decisions

| # | Decision | Notes |
|---|----------|-------|
| D1 | **Bottom-up order** (`shared` first, UI last) | A converted package only imports converted packages, so internal (Flow-only) types like `UploaderEnhancer` or `TriggerCancellableOutcome` come from real source. Top-down would mean temporarily adding them to hand-written `.d.ts` files. |
| D2 | **Babel still compiles; `tsc` only type-checks and emits declarations** | `@babel/preset-typescript` is already installed. The build output (`lib/cjs`, `lib/esm`) shouldn't change. |
| D3 | **TS project references (`tsc -b`)** | Each converted package gets a `tsconfig.json` (`composite`, `emitDeclarationOnly`, `declarationDir: lib/types`) with references to its `@rpldy` deps. `tsc -b` builds in dependency order, so CI needs no separate build step. *Validate on `shared` (step 1); if it doesn't work out, fall back to a root `paths` mapping to `src` plus a declaration emit step in `build.mjs`.* |
| D4 | **`package.json` `types` → `lib/types/index.d.ts`** for converted packages | `lib/` is gitignored and already published (packages use `.npmignore`, which excludes `src/` but not `lib/`). |
| D5 | **Type tests check the generated declarations** | `index.test-d.ts(x)` changes from `import … from "./index"` to `from "../lib/types"` (or the package name), so the contract runs against what's published. The hand-written `types/index.d.ts` is deleted. |
| D6 | **Tests, mocks and stories stay `.js`** for now | `vite.config.mjs`'s subpath resolver and the test/coverage globs assume `.js`, and tests aren't published. Converting them is a separate, optional follow-up. |
| D7 | **No `allowJs`** | `tsc` can't parse Flow-annotated `.js`, so TS must never read unconverted source. Converted packages reach unconverted ones only through their hand-written `.d.ts` (not needed with D1, except for test files). |
| D8 | **Flow weakens during the transition, and that's accepted** | Once `shared` is `.ts`, Flow can't resolve it through `main:dev` → `src/index.js`. Unconverted packages get a `flow-typed` stub (or `module.name_mapper`) that types converted deps as `any`. Vitest and the type tests cover the gap. *Confirm Flow's actual behavior in step 1.* |
| D9 | **Public type surface: open question for the maintainer** | Generated declarations export whatever `index` exports. If a package exports types from `index` that the hand-written `.d.ts` didn't, they become public. Each package PR shows the diff of exported names (old vs generated); decide once whether additions are acceptable or must be removed or marked `@internal`. |

## Step 0: tooling only, no package converted (1 PR)

Make everything that hardcodes `.js` accept `.ts`/`.tsx` as well. No behavior change.

1. `babel.config.js`: add `@babel/preset-typescript` for `.ts`/`.tsx` (overrides by `test`), keep `preset-flow` for `.js`
   → verify: `pnpm build` output unchanged (diff `lib/` before/after for one package).
2. `scripts/build.mjs`: `--extensions .js,.jsx,.ts,.tsx`, and the ignore globs also cover `*.test.ts(x)`, `types.ts`
   → verify: `pnpm build` passes.
3. `vite.config.mjs`: transform regex `\.[jt]sx?$`, package alias resolves `src/index.{ts,tsx,js}`, subpath resolver tries `.ts`/`.tsx`, coverage include/exclude cover TS
   → verify: `pnpm vitest:cov` passes, coverage numbers unchanged.
4. `eslint.config.mjs`: a `packages/**/src/**/*.{ts,tsx}` block using the existing `typescript-eslint` config (rules matching the JS block where they make sense)
   → verify: `pnpm lint` passes.
5. `scripts/ensureTypes.mjs`: for converted packages (detected by the `types` field pointing at `lib/types`) require the test file only, not `types/index.d.ts`
   → verify: `pnpm types` passes.
6. Root `tsconfig.json` becomes a solution file (`files: []`, `references: []`), with a shared `tsconfig.base.json` (`strict`, `isolatedModules`, `jsx: react-jsx`, `moduleResolution: bundler` or `nodenext`, to be decided in step 1). The existing type-test check keeps working
   → verify: `pnpm types` passes.
7. `main:dev` field: check what still reads it besides Flow (only `.flowconfig` found so far) and point it at `src/index.ts` per converted package, or drop it at the end
   → verify: grep.
8. Check `bundle.config.mjs` (`${entry.location}/src/index` has no extension, so webpack needs `.ts` in `resolve.extensions`), `.storybook/main.ts` (stories stay `.js`, but the TS source they import must compile), cypress
   → verify: `pnpm bundle` (or the existing bundle script) and `pnpm sb:build:internal` succeed.

## Per-package checklist (one PR per package)

For package `X`:

1. Rename `src/**/*.js(x)` → `.ts(x)` (not `*.test.*`, mocks or stories). Use `git mv` so history follows the files.
2. Convert the types: drop `// @flow`, `import type` stays, `{| |}` → `{ }`, `?T` → `T | null | undefined` (or `?:` on props), `$Exact<T>`/`GetExact` → `T`, `mixed` → `unknown`, `$ReadOnly` → `Readonly`, Flow suppressions → fix or `@ts-expect-error` with a reason. A codemod (`@khanacademy/flow-to-ts`) can do the first pass; review its output by hand.
3. Add `packages/…/X/tsconfig.json` (extends base, `composite`, `rootDir: src`, `declarationDir: lib/types`, references to its `@rpldy` deps) and add it to the root `references`.
4. `package.json`: `types` → `lib/types/index.d.ts`, `main:dev` → `src/index.ts`, remove the `flow-bin` devDependency.
5. Point `types/index.test-d.ts(x)` at the generated declarations; delete `types/index.d.ts`.
6. Unconverted dependents: add the Flow stub for `@rpldy/X` (D8).
7. **API gate**: list exported names from the old hand-written `.d.ts` vs the generated `lib/types/index.d.ts` and put the diff in the PR description. Nothing may be *removed*; additions follow D9.
8. Verify: `pnpm flow && pnpm lint && pnpm vitest:cov && pnpm types && pnpm build`, plus the cypress e2e for UI packages. Coverage for the package unchanged.

## Order

Follows the internal dependency graph; each step only depends on packages above it.

| Step | Package(s) | src files | Notes |
|------|------------|-----------|-------|
| 1 | `shared` | 26 | **Spike**: validates D3, D5, D8 and the step-0 tooling. Update this plan with whatever it shows before continuing. |
| 2 | `simple-state`, `safe-storage`, `life-events`, `sender`, `mock-sender` | 6, 4, 8, 6, 6 | Can be one PR each or grouped. |
| 3 | `raw-uploader`, `chunked-sender` | 2, 19 | |
| 4 | `abort` | 5 | 2 Flow suppressions. |
| 5 | `uploader` | 22 | 3 Flow suppressions; central type hub (`UploaderType`, `TriggerMethod`, …). |
| 6 | `retry`, `tus-sender` | 4, 23 | |
| 7 | `shared-ui` | 21 | First `.tsx`; React types (`RefObject`, context). |
| 8 | `uploady` | 4 | |
| 9 | `upload-button`, `upload-drop-zone`, `upload-paste`, `upload-preview`, `upload-url-input`, `native-uploady` | 3–7 each | |
| 10 | `chunked-uploady`, `tus-uploady`, `retry-hooks` | 4, 7, 6 | |

## Step 11: cleanup (1 PR)

Remove `flow-bin`, `.flowconfig`, `flow-typed/`, `flow-typed.config.json`, `@babel/preset-flow`, `eslint-plugin-ft-flow`,
`hermes-eslint` + `hermes-eslint-compat.mjs`, the Flow eslint blocks, the `flow`/`ci-flow` scripts, and the Flow mentions in `CONTRIBUTING.md` and the CI job name.
Then convert tests, mocks and stories (D6) only if wanted.
→ verify: `pnpm test` passes, `grep -ri flow` finds nothing relevant.

## Risks

- **Published type changes** (generics, overloads, React component/prop types, default exports). Covered by the type tests plus the API gate; for `uploader`, `uploady`, `shared-ui` and `chunked-uploady` also read the generated `.d.ts` by hand.
- **Flow coverage drops during the transition** (D8). Keep the migration short: don't leave it half done for months.
- **Babel/TS semantic differences** (`isolatedModules` and type-only re-exports must use `export type`). `isolatedModules` in the base config catches these.
