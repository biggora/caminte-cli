# Contributing to caminte-cli

caminte-cli is an independent repository; no sibling checkout is required.
See [AGENTS.md](https://github.com/biggora/caminte-cli/blob/master/AGENTS.md) for a file map and change recipes. Use `caminte`
for this tool and `cjs-rest` for caminte-generator; both still register `cjs`.

## Getting started

Working on the repository needs Node.js 20.19 or newer (the package runs on
Node.js 18 or newer) and npm.

```bash
git clone https://github.com/biggora/caminte-cli.git
cd caminte-cli
npm ci
```

## Before you open a pull request

```bash
npm run lint      # ESLint; it must end without an error
npm test          # the end-to-end, the parser, the validator and the security tests
```

The tests generate models into a temporary directory and compare them; a
new option or template gets its test there.

The CLI can invoke npm during initialization. Run examples in temporary
projects: `--init` requires package.json, writes configuration and installs
dependencies. `--dry-run` previews without writing or installing; `--force`
permits intentional overwrites. No database server is needed for `npm test`.

## Published core and local core

Normal `npm ci` installs the core selected by package-lock.json. Verify it
with `npm ls caminte`; a dependency range alone does not identify the version
actually tested. No local link is necessary.

To check unreleased core changes separately, run `npm pack --ignore-scripts`
in that core checkout, then install its archive here:

```bash
npm install --no-save --package-lock=false "/absolute/path/to/caminte-VERSION.tgz"
npm ls caminte
npm test
```

Replace the archive path with the actual file. Packing avoids inheriting a
linked checkout's development dependencies. Restore the locked dependency
with `npm ci`. Label the local-core result separately from the normal result.

## Baseline and archive contents

Record `git rev-parse HEAD`, `node --version` and `npm --version` inside this
repository; inspect warnings as well as exit codes. The
[December 2026 baseline](https://github.com/biggora/caminte-cli/blob/master/docs/maintenance/baseline-2026-12-16.md) records the
original checks, dependency resolution and limitations.

`npm pack --dry-run --json --ignore-scripts` lists the publishable files.
The package includes templates and this contribution guide; historical
reports, agent instructions and test tooling remain repository-only.

From a source checkout, run `node scripts/check-package.js`. It installs a
real archive into a new temporary project, checks documentation and links,
checks the installed `caminte` command, initializes SQLite scaffolding in
a project with a minimal package.json (including a dry-run preview), and
generates a User model/router and installs Express. It extracts the complete
initialization/shutdown example from the installed README and executes it through
the generated models.js, database.js and relations loader without editing them.
The example waits for autoupdate, asserts create/read/update/delete and an HTTP
read through the generated router, closes the server and disconnects the schema.
The child must exit naturally with status zero and empty stderr; the generated
SQLite file must exist. It uses normal npm
dependencies, not a local core override, and needs network access and a
working native SQLite installation. CI and publishing run this check.
Successful temporary projects are removed; failures retain the project and
print its path. For a nonstandard npm layout, use
`npm exec -- node scripts/check-package.js`.

## Code

### Adapter registry synchronization

`lib/adapter-registry.json` is a snapshot of the core's
`lib/adapter-registry.json`. `lib/adapters.js` derives accepted names,
canonical names, aliases, npm packages and help from it. Both JSON data files
are shipped in the npm archive; no sibling checkout or new core release is
needed at runtime. Version ranges live separately in `lib/driver-versions.json`
because the core registry does not specify versions.

The snapshot also includes `capabilities` (runtime, transactions, raw queries,
migration effects and schema checks). These describe Caminte operations, not
all driver features. Synchronization and its drift check copy and compare the
complete entries; keep these fields when updating names or driver packages.
The core's adapter guide documents the field values and behavior tests.

After reviewing a core registry update, run from this repository:

```bash
node scripts/sync-adapters.js ../caminte/lib/adapter-registry.json
node scripts/sync-adapters.js ../caminte/lib/adapter-registry.json --check
npm run lint -- scripts/check-package.js scripts/sync-adapters.js
npm test
node scripts/check-package.js
```

Adjust the source path for your checkout. Synchronization refuses a new npm
driver until its version range is reviewed. CI checks the snapshot against
the default branch of `biggora/caminte`; push core registry updates there before
the corresponding tooling changes. Never edit aliases in the snapshot alone.
When adding an adapter, also review connection defaults and Docker support
where applicable. Tests cover normalization, dependencies, help, drift, and
archive generation using an uppercase `SQLITE` alias with the published core.

### Style

- Write for Node.js 18, in CommonJS, the way the surrounding code is
  written.
- A name that comes from the command line (a model name, a field name, a
  path, a name read from an SQL dump) goes through `lib/validator.js` before
  it reaches a file path, generated code or an error message.
- The generated code is rendered with `_.template`; anything substituted
  into it is passed through `validator.sanitizeForTemplate`.

## Commit messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):
`type(scope): subject`.

## Reporting issues

Name the Node.js version, the caminte-cli version and the adapter, and show
the command and the smallest input that shows the problem.

## License

By contributing, you agree that your contributions will be licensed under
the [MIT License](./LICENSE).
