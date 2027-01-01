# Plan: migrate from Flow to TypeScript

## Goal

Replace Flow with TypeScript, one package per PR, and generate the published `.d.ts` from source
instead of maintaining it by hand.
Done when `flow-bin`, `.flowconfig`, `flow-typed/` and every Flow lint/babel plugin are gone,
every package's types come from `tsc`, and the existing type tests (`types/index.test-d.ts(x)`) still pass.

**Why**: Flow types are internal only. Users get the 23 hand-written `types/index.d.ts` files (~950 lines),
so every API change is typed twice and nothing checks that the two agree.
Agents write TypeScript more reliably than Flow, and a type checker is still worth keeping as a guardrail for agent-made changes.

## Release policy (maintainer)

The release after the rewrite is Uploady **2.0.0**, so breaking changes are allowed but kept to a minimum.
Internal code (storybook utils, tooling) and packages marked internal API (`shared`, `shared-ui`, `life-events`, …)
may change freely, still minimally. **No functionality changes** unless the maintainer approves, and then typically only as a bug fix.
Type-only corrections that match existing runtime behavior are not functionality changes, but are listed in the PR.

## Decisions

| # | Decision | Notes |
|---|----------|-------|
| D1 | **Bottom-up order** (`shared` first, UI last) | A converted package only imports converted packages, so internal (Flow-only) types like `UploaderEnhancer` or `TriggerCancellableOutcome` come from real source. Top-down would mean temporarily adding them to hand-written `.d.ts` files. |
| D2 | **Babel still compiles; `tsc` only type-checks and emits declarations** | `@babel/preset-typescript` is already installed. The build output (`lib/cjs`, `lib/esm`) shouldn't change. |
| D3 | **TS project references (`tsc -b`)** | Each converted package gets a `tsconfig.json` (`composite`, `emitDeclarationOnly`, `declarationDir: lib/types`) with references to its `@rpldy` deps. `tsc -b` builds in dependency order, so CI needs no separate build step. **Validated in step 1**: the solution file is `tsconfig.build.json` (not the root `tsconfig.json`, which stays the type-test project); `pnpm types` runs `tsc -b tsconfig.build.json` before the type tests and `build.mjs` runs `tsc -b` per converted package. TS 7 rejects a solution with no references (TS18002), so the file is added together with the first package. |
| D4 | **`package.json` `types` → `lib/types/index.d.ts`** for converted packages | `lib/` is gitignored and already published (packages use `.npmignore`, which excludes `src/` but not `lib/`). |
| D5 | **Type tests check the generated declarations** | `index.test-d.ts(x)` changes from `import … from "./index"` to `from "../lib/types"` (or the package name), so the contract runs against what's published. The hand-written `types/index.d.ts` is deleted. **Validated in step 1**: the other packages' hand-written `.d.ts` and type tests compile against `shared`'s generated declarations unchanged. |
| D6 | **Tests, mocks and stories stay `.js`** for now | `vite.config.mjs`'s subpath resolver and the test/coverage globs assume `.js`, and tests aren't published. Converting them is a separate, optional follow-up. |
| D7 | **No `allowJs`** | `tsc` can't parse Flow-annotated `.js`, so TS must never read unconverted source. Converted packages reach unconverted ones only through their hand-written `.d.ts` (not needed with D1, except for test files). |
| D8 | **Flow weakens during the transition, and that's accepted** | Once `shared` is `.ts`, Flow can't resolve it through `main:dev` → `src/index.js`. Unconverted packages get a `flow-typed` stub (or `module.name_mapper`) that types converted deps as `any`. Vitest and the type tests cover the gap. **Validated in step 1**, with specifics: a `flow-typed` libdef doesn't override workspace resolution and a bare `declare module.exports: any` fails on every `import type` (`value-as-type`). What works is a `.js.flow` stub per converted package (`flow-stubs/rpldy-<pkg>.js.flow`, mapped with `module.name_mapper` in `.flowconfig`) that declares each type name as `export type X = any`, values as `any`, and keeps real signatures for anything Flow code relies on to refine (`invariant` → `asserts`, `isFunction`/`isPromise` → type guards, `XhrPromise` as a class because it's used as a type). Flow's server doesn't notice stub edits: `flow stop` before re-checking. |
| D9 | **Public type surface: open question for the maintainer** | Generated declarations export whatever `index` exports. If a package exports types from `index` that the hand-written `.d.ts` didn't, they become public. Each package PR shows the diff of exported names (old vs generated); decide once whether additions are acceptable or must be removed or marked `@internal`. **Resolved for internal-API packages** by the release policy: additions are fine. Public packages: additions are listed in the PR for approval; removals need approval as a 2.0 break. |
| D10 | **Consumers need TS ≥ 5.8** (decided 2026-12-16) | Policy: support TypeScript releases from the last 2 years, like DefinitelyTyped; 5.8 (2025-02-28) is the oldest in that window today, ~86% of npm downloads. Generated `.d.ts` need ≥ 5.0 (`export type *`). To do: add a CI job running the type tests with `typescript@5.8` and document the floor in the README for 2.0. Open: whether later floor raises (rolling window) are allowed in minor releases. |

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

**Found by the step 1 spike** (step 0 couldn't show them since no `.ts` source existed yet; they land with the `shared` PR as a separate tooling commit):
- `babel.config.js`: `@babel/react` was a global preset, which parses `<T>(…) =>` in `.ts` as JSX; it's now scoped to `.js(x)` and `.tsx`. `utils/isProduction` was excluded from Babel entirely (so it kept `process.env.NODE_ENV`); the env-inlining plugin now skips that file instead, so the `.ts` version is still compiled.
- `babel.config.js`: `module-resolver` (`root: ["./"]`) only tried JS extensions, so the `all` bundle's root-relative `packages/…/src/index` imports couldn't reach a `.ts` index; `.ts`/`.tsx` added to its extensions.
- Storybook: `@storybook/addon-webpack5-compiler-babel` pins `@babel/core` 7 while the repo's presets are Babel 8; Babel 8's TS transform crashes on the Babel 7 AST of a TS `enum`. A `pnpm-workspace.yaml` override gives the addon `@babel/core` 8.
- `eslint.config.mjs`: item 4 (TS source block) was missing, so `.ts` sources got the type-test block's relaxed rules (`no-console: 0`, no import/react rules). Added `packages/**/src/**/*.{ts,tsx}` with the JS block's rules plus `@typescript-eslint/no-unused-vars`, `no-explicit-any` off.
- `main:dev` is also read by `bundle.config.mjs`, `cypress/webpack.cypress.config.mjs` and `.storybook/uploadyPreset.ts` (step 0 covered these).

## Per-package checklist (one PR per package)

For package `X`:

1. Rename `src/**/*.js(x)` → `.ts(x)` (not `*.test.*`, mocks or stories). Use `git mv` so history follows the files.
2. Convert the types: drop `// @flow`, `import type` stays, `{| |}` → `{ }`, `?T` → `T | null | undefined` (or `?:` on props), `$Exact<T>`/`GetExact` → `T`, `mixed` → `unknown`, `$ReadOnly` → `Readonly`, Flow suppressions → fix or `@ts-expect-error` with a reason. A codemod (`@khanacademy/flow-to-ts`) can do the first pass; review its output by hand.
3. Add `packages/…/X/tsconfig.json` (extends base, `composite`, `rootDir: src`, `declarationDir: lib/types`, references to its `@rpldy` deps) and add it to `tsconfig.build.json`'s `references`.
4. `package.json`: `types` → `lib/types/index.d.ts`, `main:dev` → `src/index.ts`, remove the `flow-bin` devDependency.
5. Point `types/index.test-d.ts(x)` at the generated declarations; delete `types/index.d.ts`.
6. Unconverted dependents: add `flow-stubs/rpldy-X.js.flow` and its `module.name_mapper` (D8). List what Flow code imports from `@rpldy/X` (`grep -rhoE "import (type )?\{[^}]*\} from \"@rpldy/X\"" packages`); every type name must be declared. Also check `@flow` stories that import the package's own `./src` (Flow can't resolve `index.ts`): point them at `@rpldy/X`.
7. **API gate**: list exported names from the old hand-written `.d.ts` vs the generated `lib/types/index.d.ts` and put the diff in the PR description. Nothing may be *removed*; additions follow D9.
8. Verify: `pnpm flow && pnpm lint && pnpm vitest:cov && pnpm types && pnpm build && pnpm bundle:prod && pnpm sb:build:internal`, plus the cypress e2e for UI packages. Coverage for the package stays at 100%; the line/branch *counts* change because v8 instruments the TS-transformed output differently (shared: 106 → 162 lines, 101 → 134 branches, all covered).

## Order

Follows the internal dependency graph; each step only depends on packages above it.

| Step | Package(s) | src files | Notes |
|------|------------|-----------|-------|
| 1 | `shared` | 26 | **Spike, done**: D3, D5, D8 validated; findings below and in step 0. |
| 2 | `simple-state`, `safe-storage`, `life-events`, `sender`, `mock-sender` | 5, 4, 8, 6, 6 | One PR each. All done (findings below). |
| 3 | `raw-uploader`, `chunked-sender` | 2, 19 | Both done (findings below). |
| 4 | `abort` | 5 | Done (findings below). |
| 5 | `uploader` | 22 | Done (findings below). |
| 6 | `retry`, `tus-sender` | 4, 23 | `retry`, `tus-sender` done (findings below). |
| 7 | `shared-ui` | 21 | First `.tsx`; React types (`RefObject`, context). |
| 8 | `uploady` | 4 | |
| 9 | `upload-button`, `upload-drop-zone`, `upload-paste`, `upload-preview`, `upload-url-input`, `native-uploady` | 3–7 each | |
| 10 | `chunked-uploady`, `tus-uploady`, `retry-hooks` | 4, 7, 6 | |

## Step 1 findings (`shared`)

- **Conversion choices**: `BATCH_STATES`/`FILE_STATES` are TS `enum`s (the old `.d.ts` declared enums, so consumers may use `FILE_STATES.FINISHED` as a type), frozen right after declaration like the Flow version. `invariant` has no types (no `@types/invariant` added); `index.ts` re-binds it with an `asserts` signature. `index.ts` uses `export type * from "./types"`, so the generated types need TS ≥ 5.0 (floor is 5.8, see D10). `isFunction`/`isProduction` used `module.exports`; now `export default` (the ESM build previously shipped `module.exports` too).
- **API gate** (old `types/index.d.ts` vs generated): nothing removed. Signature changes: `isProduction`/`hasWindow` are `() => boolean` (they always were functions; the old `.d.ts` said `boolean`), `scheduleIdleWork` takes `() => unknown` instead of `TimerHandler` (string handlers never worked with `requestIdleCallback`), `isEmpty`/`isPromise`/`isFunction` are now type guards, `BatchItemBase.previousBatch` is `string | null` (it's set to `null` at runtime).
- **D9 (accepted, `shared` is internal API)**: newly public names: `invariant`, `throttle`, `logger`, `triggerCancellable`, `triggerUpdater`, `parseResponseHeaders`, `XhrPromise`, `getMerge`, and the types `ProgressInfo`, `Headers`, `Cancellable`, `TriggerCancellableOutcome`, `Updater`, `MergeOptions`. They were already exported at runtime; only their types are new.
- Not verified: cypress e2e (not run in this environment).

## Step 2 findings (`simple-state`)

- **Conversion choices**: public signatures follow the old `types/index.d.ts` rather than the Flow `any`s (`createState(obj: Record<string, any>)`, `unwrap`/`isProxy`/`isProxiable` take `unknown`), so the published types don't loosen. Proxy trap keys are `string | symbol`. Built `lib/cjs`/`lib/esm` are unchanged apart from comments: the `.ts` build keeps source comments (shared's output has them too since #1231), harmless but it differs from D2's "output shouldn't change".
- **Flow stub** keeps `createState`'s generic signature and the `SimpleState<T>` type: Flow callers pass the state type explicitly (`createState<State>(…)`), so `state` stays typed.
- **API gate**: nothing removed, no signature changes. Newly public name: the `createState` named export (already exported at runtime).
- Coverage: `createState.ts` 33/34 branches; the Flow source also had one uncovered branch (31/32).

## Step 2 findings (`safe-storage`)

- **Conversion choices**: `SafeStorage` is now `Storage & { isSupported: boolean }`, following the old `types/index.d.ts` (DOM `Storage`) instead of the Flow type (`getItem`/`key` returning `?string`), so the published types don't loosen. At runtime `getItem`/`key` return `undefined` when storage isn't supported; the old `.d.ts` already hid that, kept as is. Built output unchanged apart from comments.
- **Flow stub**: `tus-sender` is the only Flow consumer; it only calls storage methods, so both exports and `SafeStorage` are `any`.
- **API gate**: nothing removed. `safeLocalStorage`/`safeSessionStorage` change from `Storage` to `SafeStorage` (adds `isSupported`, already present at runtime). Newly public name: the `SafeStorage` type.
- Coverage: 100% (19/19 lines, 8/8 branches).

## Step 2 findings (`life-events`)

- **Conversion choices**: the published shape follows the old `types/index.d.ts`, which was richer than the Flow source: `LifeEventsAPI<T>` (`target: T & WithLife`), generic `addLife`/`createLifePack`, `WithLife`, `LifePack<T>`, `unknown` for event names, `TriggerMethod` and the `EventCallback` result. The Flow `Options` type stays internal and is exported as `LifeEventsOptions`. They are type aliases now, not interfaces (no declaration merging; nobody augments them). Internals keep the Flow source's `any`s. Built output unchanged apart from comments and blank lines.
- **Open: `LifePack<T>.resolve`** is typed `() => T` (kept from the old `.d.ts`), but at runtime it always returns an array (`[].concat(creator())`). Kept as published, with a comment; correcting it is a type change for the maintainer to decide.
- **Flow stub** keeps the Flow source's types and signatures (not `any`): `TriggerMethod` is imported by 18 Flow files and `OnAndOnceMethod`/`OffMethod`/`EventCallback` by a few more, and `addLife`'s result is destructured in `uploader`.
- **API gate**: nothing removed. `addLife`'s `target`, `events` and `options` are optional (they always were at runtime; `batchItemsSender` passes two args) and `options` accepts `null`. Newly public name: `isLE` (already exported at runtime).
- Coverage: lines 100% (106/106). `lifeEvents.ts` 63/65 branches: the `[]` fallback in `findRegistrations` was uncovered in the Flow source too (44/45), and v8 now also counts `defineLifeData`'s `events = []` default, which no caller uses.

## Step 2 findings (`sender`)

- **Conversion choices**: the published shape follows the old `types/index.d.ts`: `SendOptions` is shared's (re-exported, the Flow source had its own inexact copy), `url` is `string | undefined`, `onProgress` is optional, and `OnProgress` passes `Record<string, unknown>[]` (callers pass batch items, chunks or finished chunks; `BatchItem` has no index signature, so `xhrSender` casts). `SendMethod` keeps the Flow source's generic as `SendMethod<T extends SendOptions = SendOptions>`, so the old non-generic uses still work and `chunked-sender` can pass `ChunkedSendOptions` once converted. `prepareFormData` types `FormData` as a union so the react-native fallback (`"set" in fd` / `"delete" in fd`) narrows without changing the checks. Built output unchanged apart from comments.
- **Flow stub** keeps the Flow source's types and signatures (inexact `SendOptions`, generic `SendMethod`): 19 Flow source files (24 with tests) in `uploader`, `chunked-sender`, `tus-sender`, `mock-sender` and `chunked-uploady` import them, and `chunked-sender`'s `ChunkedSendOptions` spreads `SendOptions`. `XhrSendConfig` is `any` (no Flow consumer).
- **API gate**: nothing removed. `XhrSendConfig` is a type alias now (was an interface) and its `preRequestHandler` declares all the arguments it gets at runtime (`items`, `url`, `options`, `onProgress`, `config`; the old `.d.ts` only declared `issueRequest`). `SendMethod` gains the optional type parameter. Newly public names: `XHR_SENDER_TYPE`, `MissingUrlError` (both already exported at runtime).
- Coverage: 100% (93/93 lines, 56/56 branches).

## Step 2 findings (`mock-sender`)

- **Breaks D1**: `getMockSenderEnhancer` imports `UploaderEnhancer`/`UploaderType` from `@rpldy/uploader` (step 5). Per D7 these resolve through uploader's hand-written `types/index.d.ts` (and raw-uploader's, which imports `life-events`), so `tsconfig.json` references `shared`, `life-events` and `sender` (plus `raw-uploader` since step 3); checked with a clean `tsc -b packages/core/mock-sender` after deleting every `lib/types`. Once `uploader` is converted its types live in `lib/types`, so that PR must add `uploader` to mock-sender's references. The Flow source's generic `UploaderEnhancer<UploaderCreateOptions>` becomes the `.d.ts`'s non-generic `UploaderEnhancer`.
- **Conversion choices**: the published shape follows the old `types/index.d.ts`: `MockSender` (`send: SendMethod`, so `onProgress` is optional and `url` is `string | undefined`) is in `src/types.ts` and returned by `createMockSender`. The two Flow suppressions became casts (`as unknown as XMLHttpRequest` for the fake xhr, `items` as `Record<string, unknown>[]` for `OnProgress`, as in `xhrSender`). `@rpldy/sender` and `@rpldy/uploader` stay devDependencies although the published types import them (the old `.d.ts` already did). Built output unchanged apart from comments.
- **Flow stub**: `MockSender.stories.js` is `@flow` and imported `./src`, which Flow can't resolve once it's `index.ts`; it now imports `@rpldy/mock-sender` (as `story-helpers` already does) and the stub types everything as `any`.
- **API gate**: nothing removed. `MockOptions` is a type alias now (was an interface). `createMockSender`'s `options` is optional (it always was at runtime). Newly public name: `MOCK_SENDER_TYPE` (already exported at runtime).
- Coverage: lines 100% (69/69). `mockSender.ts` 31/32 branches: the false side of `if (cancelRequest)` can't be reached (the promise executor sets it synchronously); the Flow source had the same gap (23/24).

## Step 3 findings (`raw-uploader`)

- **Types only**: the package has no runtime code. The Flow source exported generic `UploaderType<T>`/`UploaderEnhancer<T>` while the old `types/index.d.ts` exported different names (`RawUploaderType`, `RawUploaderEnhancer`, `PendingBatch`, `UploadAddMethod`, `RegisterExtensionMethod`). Both are kept: the generics carry the `.d.ts` member types and `RawUploaderType = UploaderType<RawCreateOptions>`, `RawUploaderEnhancer = UploaderEnhancer<RawCreateOptions>` (structurally the same as before). `RawCreateOptions` stays an interface (uploader's `.d.ts` extends it). `Trigger<any>` as in the `.d.ts` (Flow had `unknown`).
- **Open: `createRawUploader`** is declared by the old `.d.ts` (and used by `abort`'s type test) but doesn't exist at runtime. Kept as `export declare const` so nothing is removed; dropping it is a 2.0 break for the maintainer to decide.
- **`mock-sender` now references `raw-uploader`**: it reaches `@rpldy/raw-uploader` through uploader's hand-written `.d.ts`, which now resolves to the generated `lib/types`. Without the reference a clean `tsc -b packages/core/mock-sender` loads no raw-uploader declarations and, under `skipLibCheck`, the import silently becomes `any` (checked with `--listFiles` after deleting every `lib/types`).
- **Flow stub** is the Flow source's `types.js` verbatim: `abort` spreads `RawCreateOptions` into exact types and `uploader` passes its options type to the generics.
- **API gate**: nothing removed, no signature changes (`add`/`upload` options stay `UploadOptions | undefined` as in the `.d.ts`; only the Flow stub accepts `null`). Newly public names: `UploaderType`, `UploaderEnhancer` (generic). No runtime exports before or after: `lib/esm/index.js` was empty and is now `export {};`, `lib/cjs/index.js` gains the `__esModule` marker.
- The type test was a TODO comment; it now checks `createRawUploader`/`RawUploaderEnhancer` from `../lib/types`.

## Step 3 findings (`chunked-sender`)

- **Breaks D1 like `mock-sender`**: `getChunkedEnhancer` types against uploader's hand-written `.d.ts` (non-generic `UploaderEnhancer`/`UploaderType`), so `tsconfig.json` references `shared`, `simple-state`, `life-events`, `sender` and `raw-uploader`; checked with a clean `tsc -b packages/core/chunked-sender --listFiles` after deleting every `lib/types` (raw-uploader's and life-events' generated declarations are loaded). The `uploader` PR must add it to the references.
- **Conversion choices**: `CHUNK_EVENTS` is a TS `enum` (the old `.d.ts` declared one), frozen with `devFreeze` right after declaration as the Flow version was (so production still doesn't freeze it). `trigger` is shared's `Trigger<any>` throughout (what `triggerUpdater` and uploader's `UploaderEnhancer` take) instead of life-events' `TriggerMethod`, which removes casts. `ChunkedSender.send` is `SendMethod<ChunkedSendOptions>` (Flow's generic; plain `SendOptions` still fits since `startByte` is optional) and `ChunkedSendOptions = SendOptions & { startByte?: number }`. The Flow suppressions in `utils` became casts; `OnProgress`'s `Record<string, unknown>[]` gets the `xhrSender`-style casts for items and chunks. Built output unchanged apart from comments, line breaks, the enum's codegen and one dropped unused arrow parameter.
- **Open: `createChunkedSender`'s `trigger`** is optional in the published types (the old `.d.ts` omitted it and the type test calls it with options only), but chunked sends need it at runtime (`triggerUpdater` calls it). Kept optional with one cast at the boundary, no runtime guard; making it required is a 2.0 break for the maintainer to decide.
- **Open: `hasWindow`** is declared by the old `.d.ts` but was never exported at runtime. Kept as `export declare const` (like `createRawUploader`) so nothing is removed.
- **Flow stub** is the Flow source's `types.js` plus the values with their Flow signatures: `tus-sender` spreads `ChunkedOptions` and imports `ChunkedSender`/`ChunkedSendOptions`, `chunked-uploady` types its props and event hooks with the event data types. `createChunkedSender` is `any`, as Flow saw it before (it was re-exported through `chunkedSender/index.js`, which had no `@flow` header; typing it makes `tus-sender` fail: exact `ChunkedOptions` rejects `TusOptions`' extra properties). `ChunkedSender.stories.js` imports `@rpldy/chunked-sender` instead of `./src`.
- **API gate**: nothing removed. `ChunkedOptions` is a type alias now (was an interface). `createChunkedSender`'s `options` accepts `undefined`/`null` and it takes the optional `trigger` (both already so at runtime); `ChunkedSender.send` accepts `startByte` in its options. Newly public names: `CHUNKED_SENDER_TYPE`, `CHUNKED_DEFAULT_OPTIONS` (both already exported at runtime) and the types `MandatoryChunkedOptions`, `ChunkedSendOptions`, `OnProgress`, `SendOptions`, `SendResult`.
- Coverage: lines 100% (203/203). Branches 89/91: 2 uncovered in `sendChunk`; the Flow source also had 2 uncovered there (78/80).

## Step 4 findings (`abort`)

- **D1 holds**: src only imports `shared` and `raw-uploader` (both converted), so `tsconfig.json` references `shared`, `life-events` (raw-uploader's declarations import it) and `raw-uploader`; checked with a clean `tsc -b packages/core/abort --listFiles` after deleting every `lib/types`. `@rpldy/simple-state` is a declared dependency but src never imports it; left as is.
- **Conversion choices**: `getAbortEnhancer` keeps the Flow source's generic as `<T extends RawCreateOptions = RawCreateOptions>() => UploaderEnhancer<T>`: the default makes `getAbortEnhancer()` the old `.d.ts`'s `RawUploaderEnhancer` (a plain `<T>` would infer `unknown`, and `UploaderType<T>` is invariant). The positional Flow function types (`AbortBatchMethod`, `AbortAllMethod`, `AbortItemMethod`) got parameter names, `InExactRawCreateOptions` became `RawCreateOptions`, and `CreateOptionsWithAbort` is `RawCreateOptions & AbortMethodsOptions`. The `flat` suppression is gone (`lib: esnext`); the `update(… as any)` suppression stays a cast. Built output unchanged apart from comments and the local binding name in `index`.
- **Open: the named `getAbortEnhancer` export** is declared by the old `.d.ts` but `index` only had the default export at runtime. Kept as `export declare const` (like `hasWindow`/`createRawUploader`) so nothing is removed; adding it at runtime or dropping it from the types is for the maintainer to decide.
- **Flow stub** is the Flow source's `types.js` verbatim plus the generic default export: `uploader` spreads `CreateOptionsWithAbort` into its exact options, uses `AbortsMap` and calls `getAbortEnhancer()`.
- **API gate**: nothing removed. `getAbortEnhancer` gains the optional type parameter (same type when omitted). Newly public names (`abort` is an internal package): the types `AbortMethod`, `AbortsMap`, `AbortAllMethod`, `AbortBatchMethod`, `AbortResult`, `AbortItemMethod`, `CreateOptionsWithAbort` (already exported from the Flow `index`). The type test is unchanged apart from its import path.
- Coverage: 100% (44/44 lines, 20/20 branches).

## Step 5 findings (`uploader`)

- **D1 holds**: `tsconfig.json` references `shared`, `simple-state`, `life-events`, `sender`, `raw-uploader` and `abort` (all imported by src). `mock-sender` and `chunked-sender` now reference `../uploader`; after deleting every `lib/types` and doing a clean `tsc -b tsconfig.build.json`, both resolve `@rpldy/uploader` to `uploader/lib/types/index.d.ts`.
- **Two type layers**: the published types follow the old `.d.ts`. `CreateOptions`, `UploaderType`, `UploaderEnhancer` and `UploaderCreator` are non-generic, and `composeEnhancers` is `(...UploaderEnhancer[]) => UploaderEnhancer`. Internally the code keeps the Flow source's `UploaderCreateOptions` and `UploadyUploaderType` (raw-uploader's generic `UploaderType<UploaderCreateOptions>`). The two layers meet in `uploader.ts`, with casts on the enhancer call and on `createUploader`'s return (`createUploader` is typed as `UploaderCreator`). The Flow `index` exported raw-uploader's generic `UploaderType`/`UploaderEnhancer`; TS consumers see the same types as before.
- **`UPLOADER_EVENTS`** is a real enum plus `devFreeze` (like `CHUNK_EVENTS`), so `UPLOADER_EVENTS.ITEM_START` still works as a type.
- **Flow suppressions**:
  - `batch`: the two suppressions became typed callbacks and casts (`ArrayLike<UploadInfo>`; files can be an array or a `FileList`).
  - `preSendPrepare`: the suppression became a cast of `triggerUpdater`'s result to its promise (an event name is passed).
  - `processFinishedRequest`: the suppressions were dropped by typing the map.
  - Five `let`s became `const`; `prefer-const` only runs on TS.
  - Built output is unchanged except for comments, the enum and those `const`s (checked with a comment-stripped diff of `lib/cjs` and `lib/esm`).
- **Open: `throttle(…, PROGRESS_DELAY, true)`** in `batchItemsSender`: `just-throttle` takes an options object as its 3rd argument, so `true` is ignored at runtime (leading is the default anyway). It is kept under `@ts-expect-error`. Removing the argument is for the maintainer to decide.
- **Open: `null` options at runtime**: `getMandatoryOptions` sets `destination: null` when none is given, and `DEFAULT_OPTIONS.send` is `null`. The public `CreateOptions` types them as `T | undefined`. The internal code casts and the public type was not loosened.
- **Relative imports**: `Uploader.stories.js` and `story-helpers/ProgressReportTable.jsx` imported the package's src by relative path; they now import `@rpldy/uploader`.
- **Flow stub** contains:
  - the Flow source's `types.js`;
  - the Flow `index`'s type re-exports;
  - value declarations with the Flow signatures.
  `ui/uploady` re-exports it with `export *`.
- **API gate**: nothing removed. Every name from the old `.d.ts`, including `SendOptions` (now via `export *` from `@rpldy/sender`), compiles against the generated types. Newly public names, already exported at runtime or by the Flow `index`, need approval:
  - values: `DEFAULT_OPTIONS`, plus `send`, `getXhrSend`, `XHR_SENDER_TYPE` and `MissingUrlError` (via `export *`);
  - types: `UploaderCreateOptions`, `UploadyUploaderType`, `RawCreateOptions`, `TriggerMethod`, plus `SendMethod`, `OnProgress`, `SenderProgressEvent`, `SendResult` and `XhrSendConfig` (via `export *`).
  The type test is unchanged apart from its import path.
  `@rpldy/uploady`'s types are unaffected: it gets uploader names through `shared-ui`'s `.d.ts`, which re-exports an explicit list. A probe of `uploady/types` with `skipLibCheck: false` compiles.
- **Coverage**: 100% of statements, functions and lines; branches 270/273 with the same 210 tests. Master shows 515 statements and 224/226 branches. The instrumented totals differ (TS vs Flow source), and one more branch is reported uncovered (`processBatchItems.ts`, `getAllowedItem`'s `item &&`), although the tests and the built logic are identical. This instrumentation difference was not root-caused.

## Step 6 findings (`retry`)

- **D1 holds**: src imports `shared`, `simple-state` and `uploader`. `tsconfig.json` also references `life-events`, `sender`, `raw-uploader` and `abort`, because uploader's declarations import them. Checked with a clean `tsc -b packages/core/retry --listFiles` after deleting every `lib/types`: every `@rpldy` dep resolves to its generated `lib/types/index.d.ts`.
- **Conversion choices**: `retryEnhancer` is typed as uploader's public `UploaderEnhancer`, with the public `UploaderType` and shared's `Trigger<any>`, like `chunked-sender`. This replaces the Flow `UploaderType<UploaderCreateOptions>` and `TriggerMethod`, and needs no casts. `RETRY_EXT` keeps its `: symbol` annotation, so it isn't emitted as `unique symbol`. `?T` parameters became optional or `T | null`. There were no Flow suppressions. Built output is identical to master's once comments are stripped (`lib/cjs`, `lib/esm`).
- **Name mismatch**: the old `.d.ts` exported `RetryBatchMethod`, while the Flow `index` exported `BatchRetryMethod`. `retry-hooks`' `.d.ts` uses the first name and its Flow source the second. Both are exported now, with `RetryBatchMethod = BatchRetryMethod`. A probe of `retry-hooks/types` with `skipLibCheck: false` compiles, and a negative assignment to `RetryBatchMethod` fails, so the type isn't `any`.
- **Flow stub** holds the Flow `types.js` method types, the consts, and `retryEnhancer` as `UploaderEnhancer<UploaderCreateOptions>` (retry-hooks re-exports it). `@rpldy/retry` previously resolved through `main:dev`; it now has a `module.name_mapper`.
- **API gate**: nothing removed. `RetryMethod`'s parameter is named `itemId` (was `id`). Newly public names, already exported at runtime or by the Flow `index`: the value `RETRY_EXT` and the type `BatchRetryMethod`. The type test is unchanged apart from its import path.
- **Coverage**: 100% of lines (54/54) and functions (17/17). Branches are 17/18; the uncovered one is `onItemFinalized`'s not-failed path (the tests only finalize `ERROR`/`ABORTED` items). The Flow source also left 1 branch uncovered (9/10), but lcov reports it on a function-signature line, so the mapping is off. The instrumented totals differ, as in step 5; not root-caused.

## Step 6 findings (`tus-sender`)

- **D1 holds**: `tsconfig.json` references `shared`, `simple-state`, `safe-storage`, `life-events`, `sender`, `raw-uploader`, `abort`, `uploader` and `chunked-sender`. src no longer imports `life-events`; the reference is there because the declarations of `uploader` and `chunked-sender` import it. Checked with a clean `tsc -b packages/core/tus-sender --listFiles` after deleting every `lib/types`: all 9 `@rpldy` deps resolve to their generated `lib/types/index.d.ts`. Note: src imports `@rpldy/uploader` at runtime (`UPLOADER_EVENTS`), but it is only a devDependency. This predates the conversion and was left unchanged.
- **Conversion choices**:
  - `getTusEnhancer` returns uploader's public `UploaderEnhancer`, with `UploaderType`, like `retry`.
  - Internally the trigger is `Trigger<unknown>`, because one trigger serves every event. The `RESUME_START` and `PART_START` `triggerUpdater` calls narrow it to that event's response type, which replaced two `as any as Promise<…>` casts and two `as any`s. The Flow code passed the event data type (`ResumeStartEventData`, `PartStartEventData`) as `triggerUpdater`'s generic, but the generic is the handler response type. The public `.d.ts` and the built output are unchanged.
  - `TUS_EVENTS` is a real enum plus `devFreeze`, like `CHUNK_EVENTS`.
  - `MandatoryTusOptions` is the options type after defaults are merged. It replaces the Flow code's reliance on the inexact `TusOptions`.
  - Flow `Object` headers became `Record<string, string>`.
  - `?T` trailing parameters became optional.
- **Flow suppressions**:
  - `createUpload`: the `Location` header suppression became a cast to `string`.
  - `initParallelTusUpload`: `params: null` is kept under `@ts-expect-error`, because `SendOptions.params` doesn't allow `null`. Changing it to `undefined` would be a runtime change.
  - `tusSend`: one `let` became `const`.
  - Built output is unchanged except for comments, the enum and that `const` (checked with a comment-stripped diff of `lib/cjs` and `lib/esm`).
- **Old `.d.ts` names**: `TusResumeStartEventData`, `TusResumeStartEventResponse`, `TusPartStartEventData` and `TusPartStartEventResponse` are kept as aliases of the Flow source's types. `tus-uploady`'s `.d.ts` imports them. A probe showed that each is mutually assignable with the old `.d.ts` type, and that a negative assignment fails (so none is `any`). `tus-uploady/types` compiles with `skipLibCheck: false`.
- **Flow stub**: `TusOptions` is a real object type that spreads `ChunkedOptions`, because `tus-uploady` spreads `$Exact<TusOptions>`. It also holds the event types, the `Tus*` aliases and the values with their Flow signatures. `TusSender.stories.js` imports `@rpldy/tus-sender` instead of `./src`.
- **API gate**: nothing removed. Changes that need approval:
  - `clearResumables` was `() => void` in the old `.d.ts` and is now `(options: TusOptions) => void`. At runtime it throws without options, and `tus-uploady` always passes them.
  - `getTusEnhancer`'s `options` is now optional (it was required). The runtime merges in defaults.
  - Newly public names, already exported by the Flow `index`:
    - values: `TUS_SENDER_TYPE`, `TUS_EXT`;
    - types: `ResumeStartEventData`, `ResumeStartEventResponse`, `PartStartEventData`, `PartStartResponseData`.
  - The type test is unchanged apart from its import path.
- **Coverage**: 100% of lines (473/473) and functions (119/119). Branches are 258/263; master's Flow source is at 211/215 (measured on `origin/master`, same 146 tests). The uncovered branches are the same fallbacks: `handleEvents` (`headers || {}`), `handleParallelTusUpload` (`|| []`), `tusSend` (`abort() || false`), `initParallelTusUpload` (`chunkSize || DEFAULT_CHUNK_SIZE`). The fifth is `resumeUpload`'s `if (pXhr)` else path. Its logic is unchanged from master, but master doesn't report it (lcov puts master's misses on function-signature lines, so the mapping is off). Neither side has an ignore comment. The instrumented totals differ, as in step 5; not root-caused.

## Step 11: cleanup (1 PR)

Remove `flow-bin`, `.flowconfig`, `flow-typed/`, `flow-typed.config.json`, `@babel/preset-flow`, `eslint-plugin-ft-flow`,
`hermes-eslint` + `hermes-eslint-compat.mjs`, the Flow eslint blocks, the `flow`/`ci-flow` scripts, and the Flow mentions in `CONTRIBUTING.md` and the CI job name.
Then convert tests, mocks and stories (D6) only if wanted.
→ verify: `pnpm test` passes, `grep -ri flow` finds nothing relevant.

## Risks

- **Published type changes** (generics, overloads, React component/prop types, default exports). Covered by the type tests plus the API gate; for `uploader`, `uploady`, `shared-ui` and `chunked-uploady` also read the generated `.d.ts` by hand.
- **Flow coverage drops during the transition** (D8). Keep the migration short: don't leave it half done for months. After `shared`, Flow sees its values as `any` except the refining functions kept in the stub.
- **Two Babel majors**: anything else that brings its own `@babel/core` 7 and loads `babel.config.js` breaks on TS syntax whose AST changed in Babel 8 (as Storybook did).
- **Babel/TS semantic differences** (`isolatedModules` and type-only re-exports must use `export type`). `isolatedModules` in the base config catches these.
