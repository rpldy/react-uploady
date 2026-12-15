# Architecture

## Release process

How to release: [RELEASE.md](./RELEASE.md).

All packages are released together with the same version (lerna fixed mode, `--force-publish=*`).
Releases run in two GitHub workflows, with a manual review in between:

1. **Uploady Prepare Release** (`.github/workflows/release-prepare.yml`, run on `master`)
   - Fails right away if a previous release PR (`release-<version>` branch) is still open, or if `lerna.json` is behind the latest release tag.
   - `scripts/release/prepareRelease.mjs` collects the commits on master's first-parent line since the last stable
     release tag branched off master (`git merge-base vX.Y.Z HEAD`), calculates the next version and adds a suggested entry at the top of `CHANGELOG.md`.
     Using the tag rather than the squash-merged release commit means commits merged to master while a release PR was open land in the next entry.
   - `version: auto` picks the bump from conventional commits: breaking (`!` / `BREAKING CHANGE`) → major, `feat` → minor, otherwise patch.
     Pre-releases (`prepatch`/`preminor`/`premajor`/`prerelease` + `rc`/`alpha`) are always chosen explicitly.
   - Pushes a `release-<version>` branch and opens the `chore: release v<version>` PR.
2. **Manual review**: edit the entry in `CHANGELOG.md` on the release branch (reword, trim, credit contributors).
3. **Uploady Release** (`.github/workflows/release.yml`, run on the release branch)
   - Reads the version from the latest `## x.y.z` heading in `CHANGELOG.md`, so the reviewed entry is the one released,
     and sets the heading's date to the publish date.
   - Doesn't merge master: only the commits listed in the reviewed entry are released.
     `rc` versions publish with the `next` dist-tag and `alpha` versions with `alpha`.
   - Versions all packages, builds, publishes to npm, tags and creates the GitHub release from the changelog entry.
4. Squash-merge the release PR keeping its title (release commits are left out of the next entry by that title).

Changelog entry generation (`scripts/release/changelogEntry.mjs`):

- Sections: Features (`feat`, `perf`), Bug fixes (`fix`), Docs (`docs`), Internal (everything else).
- Each line is labeled with the affected packages: the commit scope if it's a package name, otherwise the packages
  whose files the commit changed (`all` above 3 packages or when no package changed, `ci` for `.github/`-only changes).
- Dependabot commits (`deps`/`deps-dev` scopes) collapse into a single "upgrade dev deps" line; release and bundle-size report commits are skipped.

**Why this design**: the existing lerna flow already handled versioning and publishing well, and off-the-shelf tools
(release-please, changesets, lerna's conventional-commits mode) can't produce the existing changelog format.
Commit messages alone aren't enough for good release notes, so the generated entry is a suggestion reviewed in the release PR.
PR titles are linted (`pr-title.yml`) since squash-merged PR titles are the commits the entry is generated from.

## Type checking: Flow → TypeScript (in progress)

Source was typed with Flow, while consumers get hand-written `types/index.d.ts` files checked by `types/index.test-d.ts(x)`.
The packages are being migrated to TypeScript one at a time, bottom-up along the internal dependency graph: [plans/flow-to-ts.md](./plans/flow-to-ts.md).

- Babel still compiles (`@babel/preset-typescript`); `tsc -b` (project references) only type-checks and emits `lib/types/*.d.ts`.
- Converted packages publish generated declarations; the type tests remain the public-API contract.
- `tsconfig.build.json` references the converted packages (`pnpm types` and `build.mjs` run `tsc -b`); the root `tsconfig.json` stays the type-test project.
- Unconverted (Flow) packages see converted ones through `flow-stubs/rpldy-<pkg>.js.flow` (mapped in `.flowconfig`): types are `any`, except signatures Flow needs for refinement (e.g. `invariant`). Flow can't read `.ts`, and checking against `any` is the accepted cost until the migration ends.

**Why**: Flow types were internal only, so every API change was typed twice (Flow + `.d.ts`) with nothing checking that they agree.
TypeScript removes that duplication, and agent-driven changes work better with it than with Flow.
