# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

The version in `package.json` is 1.3.3, which was never published: the last
release on npm is 1.3.1 (2017-01-22). Everything below comes after it.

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
- `overrides` in `package.json` install glob 15 and minimatch 11 for mocha,
  which asks for the versions that have advisories of December 2026, and
  uuid 11.1.1 for caminte 0.4.1, which asks for 3.4.0 (CVE-2026-41907).
  uuid comes with caminte only, and the one call there, `uuid.v1()` in the
  couchbase adapter, works the same on 11.1.1.
- A `files` whitelist: the package contains `bin/`, `lib/`, `templates/`
  and this file.
- The tests are part of the repository (`.gitignore` used to leave `test/`
  out): 162 tests, `npm test`.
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

[Unreleased]: https://github.com/biggora/caminte-cli/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/biggora/caminte-cli/releases/tag/v1.0.0
