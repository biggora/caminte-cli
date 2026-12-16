# caminte-cli

Scaffolds models, routes, tests and OpenAPI documents inside a Node.js project.
Use the `caminte` executable. To generate a complete Express application,
use [caminte-generator](https://github.com/biggora/caminte-generator) instead.
Both packages also register `cjs`; use their distinct executable names.

## Start here

- [README.md](./README.md): commands, field syntax and generated files.
- [CONTRIBUTING.md](./CONTRIBUTING.md): setup and test requirements.
- [Ecosystem guide](https://github.com/biggora/caminte/blob/master/docs/ecosystem.md).

## File map

| Task | Files |
|------|-------|
| Options, actions, connection defaults and file writes | `bin/caminte` |
| Names, aliases, drivers and help | `lib/adapters.js`, `lib/adapter-registry.json`, `lib/driver-versions.json` |
| Core registry synchronization and tests | `scripts/sync-adapters.js`, `test/adapters.test.js` |
| Validate names, paths and template inputs | `lib/validator.js` |
| Parse SQL dumps | `lib/sqlparser.js` |
| Generate OpenAPI | `lib/swagger.js` |
| Generated models, loaders, routes and tests | `templates/` |
| CLI behavior, output files, overwrite and dry-run checks | `test/cli.e2e.test.js` |
| Input safety | `test/security/input-validation.test.js` |
| Archive installation and generated consumer project | `scripts/check-package.js` |

## Commands

Use the Node version in `.nvmrc`, inside this repository:

```bash
npm ci
npm run lint
npm test
```

Tests spawn the CLI and use temporary projects. Some initialization cases
invoke npm; consult the existing test helpers when reproducing a failure.
No database server is needed for the repository's normal test suite.

## Change recipes and constraints

- Registry snapshots retain `capabilities` as well as names and drivers.
  Copy the complete core registry with the sync script; consult the core's
  generated adapter guide for migration effects and API limitations.

- Keep CommonJS and match the surrounding style.
- Options and generated-file changes belong in `bin/caminte`, the affected
  template, `test/cli.e2e.test.js`, and README.md.
- Inputs reaching paths or generated source go through `lib/validator.js`.
  Keep the security suite covering those paths.
- Templates use `_.template`; preserve input sanitization.
- Preserve `--dry-run`: no files, directories, package edits or installations.
- Keep the README's complete lifecycle example executable. The archive check
  runs that installed example through generated models.init(app), awaits
  autoupdate, checks CRUD/HTTP and disconnect, and rejects child stderr.
- Document noninteractive commands using explicit options; do not add
  `--force` to a recipe unless overwriting existing files is intended.
- `--init` requires a project `package.json` and invokes `npm install`.
  Dependency and script sections are optional; initialization adds missing maps.
  Run scaffolding in a temporary project when checking examples.
- Sync the registry snapshot from core with `scripts/sync-adapters.js`;
  see CONTRIBUTING.md. Do not maintain a second alias list in the executable.
  Version ranges are a separate policy in `lib/driver-versions.json`.
  Initialization normalizes aliases after applying `package.json` preferences.
  Keep the CLI-only `maria` alias and unknown external adapter warning path.
  HTTP is browser-only; interactive selection offers Node adapters.
- Do not assume a sibling checkout of `caminte` is installed: the default
  dependency is the version selected by `package-lock.json`.

Historical results are in [the baseline](./docs/maintenance/baseline-2026-12-16.md).
The complete generated initialization/CRUD/shutdown recipe is in README;
[the lifecycle follow-up](./docs/maintenance/generated-lifecycle-2026-12-16.md)
records its archive-consumer validation.
The subsequent clean-clone execution without implementation reads is recorded
in [the documentation-only recheck](./docs/maintenance/docs-only-recheck-2026-12-16.md).
Candidate release verification is recorded in
[the release preparation](./docs/maintenance/release-preparation-2026-12-16.md).
