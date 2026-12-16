# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.1] - 2026-12-16

- Include contribution documentation in npm archives and repository agent
  instructions; run generated model-default assertions on Node 24 as well.

- Document generated model/schema access, awaited initialization and shutdown;
  run the installed README lifecycle example through generated loaders/routes
  in the clean archive consumer check.

- Fix `--init` for minimal package.json files without dependencies or scripts,
  preserving dry-run previews without file writes or npm installation.

- Include core adapter capabilities in the registry snapshot, synchronization
  checks and archive tests; retain existing commands and generated APIs.

- Derive Node adapter names, aliases, driver dependencies and help from a
  bundled snapshot of the caminte registry, with an explicit sync script and
  CI drift check. Preserve existing commands and driver version ranges.
- Accept core aliases case-insensitively and write canonical adapter names
  into generated configuration, including `postgresql` and `arangodb`.
- Test alias generation, registry synchronization and installed npm archives.
- Include all Node adapters in interactive selection, retain legacy `maria`,
  recognize `memory` without a warning, and omit obsolete RethinkDB extras.
- Use the Neo4j driver's Bolt port (7687) in new configuration.

## [2.0.0] - 2026-12-15

Major modernized release (previous release on npm was `1.3.1` from 2017-01-22). Everything below comes after it.

### Added

- `--interactive` (`-I`): an interactive mode
- `--typescript`: models as TypeScript (`.ts`); `--esm`: models as ES
  modules; `--json-schema`: a JSON Schema of the models
- `--dry-run` (`-n`): a preview of the changes, without writing files
- Validation of model names, field names and paths (`lib/validator.js`): a
  name is checked before it reaches a file path or generated code
- The templates `Model.ts.ejs` and `Model.esm.ejs`

### Changed

- Node.js 18 or newer (`engines.node` is `>=18.0.0`). Working on the
  repository needs Node.js 20.19 or newer.
- ESLint 10 with a flat config and `npm run lint`; workflows on GitHub
  Actions for the tests and for the release on a tag `v*`; Dependabot.
- Updated dependency on `caminte` to `^1.0.0` and aligned scaffolded database
  driver versions (`sqlite3@^6.0.1`, `mongodb@^7.10.0`, `mongoose@^9.13.4`,
  `redis@^6.4.0`, `neo4j-driver@^6.3.2`, `arangojs@^10.7.0`,
  `node-firebird@^2.27.1`, `mysql2@^3.26.6`, `pg@^8.23.1`,
  `cassandra-driver@^4.10.0`, `couchbase@^4.8.0`) with `caminte@1.0.0`.
- `overrides` in `package.json` install glob 15 and minimatch 11 for mocha.
- Publishing workflow (`.github/workflows/publish.yml`) uses npm OIDC Trusted
  Publishing on Node.js 24 (`environment: npm-publish`).
- A `files` whitelist: the package contains `bin/`, `lib/`, `templates/`
  and this file.
- The tests are part of the repository (`.gitignore` used to leave `test/`
  out): 163 tests, `npm test`.
- The README says what the commands make: the files of `--init`, the name
  a model or a route gets, what a field is (its types and its default),
  which driver each adapter brings, the structure of the generated project
  and what `swagger.json` is (an OpenAPI 3.0 document). The tracking
  beacons of two services that are gone were removed.

### Fixed

- A default that is not a number or a boolean (`name:string:todo`) was
  written into the model as the bare word, and the model failed to load
  with a `ReferenceError`. It is written as the string it is now; a
  number and `true` / `false` are written as they were.
- A generated route required `boom`, which `--init` does not put into the
  dependencies of the project, so the route could not be loaded. The
  error answers (`{ statusCode, error, message }` with 400, 404 and 422)
  are made without it.
- The CLI asked for `templates/Model.ejs`, and the package of 1.3.1 shipped
  `templates/model.ejs`: on a case-sensitive file system (Linux) every
  command ended with `ENOENT`. The template is `Model.ejs` in the code and
  in the package.
- `templates/models.ejs` now passes `app.models` to `module.exports.relations(app.models)` so `models/relations.js` receives the loaded models.
- `processDump` no longer emits a stray leading comma before `indexes: { ... }` when a dumped table has `KEY` indexes and `PRIMARY KEY (id)`.
- `fs.writeFile` was called without a callback: on Node.js 10 and newer
  the first written file crashed the CLI with a `TypeError`. The files are
  written with `fs.writeFileSync`.

### Removed

- `.eslintrc.js` and `.jshintrc`

## [1.3.1] - 2017-01-22

The last release on npm before this changelog was kept; the commit history
of the repository says what it changed.

## [1.0.0]

First release of the command line tool: the structure of a project, models,
routes, the Swagger document and the SQL dump parser.

[Unreleased]: https://github.com/biggora/caminte-cli/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/biggora/caminte-cli/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/biggora/caminte-cli/releases/tag/v1.0.0
