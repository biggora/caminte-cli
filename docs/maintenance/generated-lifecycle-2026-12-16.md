# Generated application lifecycle — 2026-12-16

Base CLI commit: `a2a376e`. Related store documentation base: `9583e2e`.
This follow-up closes the documentation gap recorded in
[the independent onboarding trial](./agent-onboarding-2026-12-16.md): model/schema
access, awaited table initialization, application use and disconnect.

## Changes and consumer path

README now includes a complete executable lifecycle.cjs after the initialization,
model and route commands. It uses the generated development SQLite configuration
and unmodified models.js, database.js, model, relations and router files.
It documents synchronous models.init(app), app.models.User, caminte.schema and
caminte.model('User'), and disables the loader's non-awaited AUTOUPDATE path.

The example awaits schema.autoupdate after registering models/relations, asserts
create/read/update/delete, starts Express only after initialization, reads the
updated row through the generated HTTP router, closes the server and awaits
schema.disconnect in nested finally blocks. The success message follows closure;
the process exits naturally without process.exit or readiness polling.

The existing archive checker now extracts this exact example from the installed
README. It no longer creates a separate in-memory Schema or manually invokes the
model definition function. It uses the generated db/test.db file. Before adding
Express it verifies that initialization installed real application directories for
caminte, sqlite3 and underscore, so a failed init installation cannot be hidden
by a later npm install. The lifecycle child must exit zero with empty stderr,
print its success marker, and leave a nonempty SQLite file.

CONTRIBUTING and AGENTS describe that check; the existing CI/publishing package
jobs already invoke it. No CLI runtime, templates, public APIs, commands,
dependency manifests or lockfiles changed. The other documentation change in
this stage removes connect-caminte MIGRATION.md's obsolete requirement to use
a repository checkout of the core and explains ordinary npm driver installation
versus explicitly testing an unreleased core archive.

## Verification

All checks were run on Windows. The clean archive consumers used published
caminte 1.0.1, without a sibling override or inherited node_modules.

| Check | Result |
|-------|--------|
| CLI npm test, Node 20.19.4/npm 10.8.2 | 218 passing |
| CLI npm run lint -- scripts/check-package.js | Zero errors; 29 existing warnings in unchanged files |
| Final archive checker lint | Passed without warnings |
| CLI archive consumer, Node 20.19.4/npm 10.8.2 | Passed; README lifecycle, generated CRUD/router, disconnect and empty child stderr |
| CLI archive consumer, Node 22.23.1/npm 10.8.2 | Passed, including temporary-project cleanup |
| CLI archive consumer, Node 24.21.0/npm 11.19.0 | Passed, including temporary-project cleanup |
| Store archive consumer after MIGRATION update, Node 20.19.4 | Documentation/links, memory/SQLite sessions and consumer types passed |
| Git diff checks in CLI/store | Passed; runtime, templates, manifests and public commands unchanged |

Node 22 used the retained isolated working Node/npm toolchain from the earlier
packaging stage, rather than modifying the host installation. The Node 20 archive
run passed before the final cleanup-retry-only adjustment; the final Node 22/24
runs exercise that adjustment. Successful temporary projects were removed by the
checker.

## Failed attempts retained

The first example asserted strict Boolean false on a reloaded SQLite field,
but received numeric 0. The documentation now checks numeric Boolean values
explicitly and notes SQLite's 0/1 representation. No ORM behavior was changed.

Initial parallel Node 22/24 checks passed the generated lifecycle assertions,
then failed overall while removing temporary projects with EBUSY/EPERM on
Windows. They were not counted as successful checks. The checker now gives its
guarded temporary-directory removal five bounded native retries at 100ms base
delay. Sequential final runs both passed. Some npm installation runs also
reported cleanup warnings; Node 24 reported an sqlite3 install-scripts policy
warning. The lifecycle children themselves emitted no stderr.

Raw logs, including those failed attempts, are retained in the enclosing
workspace at `reports/2026-12-16-cli-lifecycle/`. These are package consumer
checks, not a new blinded agent trial. Linux CI, additional adapters and
cross-process application persistence were not tested in this stage.
