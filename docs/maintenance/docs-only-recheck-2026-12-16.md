# Documentation-only CLI consumer recheck — 2026-12-16

Tested commit: `5d598cfe5585df855b95fc21e1d5779414fe4bf5`.
Result: **installation, generation, full CRUD, generated HTTP route and shutdown
completed using the documentation, without new source inspection or workarounds.**

This follows the [original onboarding trial](./agent-onboarding-2026-12-16.md),
which required implementation reads to finish lifecycle integration, and
[the lifecycle documentation update](./generated-lifecycle-2026-12-16.md).
Those historical reports were not rewritten.

## Isolation and reading policy

A new local clone was created with git clone --no-hardlinks at the tested commit.
There were no inherited node_modules, Git alternates or sibling core links.
Normal npm ci installed the development dependency selected by its lockfile.
The clone was packed and the actual archive installed in a separate tool
consumer. A third, sibling application directory kept the generated application
outside the tool consumer's dependency search ancestry.

This attempt read AGENTS.md, README.md, CONTRIBUTING.md and .nvmrc, plus package
manifests, lockfile snapshots and Git metadata. The complete lifecycle program
was copied verbatim from the installed archive's README into lifecycle.cjs.
Its SHA-256 matches the documented code block. It was not adapted or patched.

No CLI/core implementation, templates, tests, package-checker implementation,
generated models.js/database.js/model/relations/router source was opened in
this attempt. Generated files were checked for existence, not inspected.
The repository package checker was neither read nor invoked; a separate command
recorder executed documented CLI/npm commands and the README program.

The installed public caminte command was selected through the tool consumer's
local npm bin directory on PATH and executed using the normal Windows shim.
No global installation or global configuration was changed. Published core and
driver installations were verified as real directories, without links.

## Commands and assertions

1. Install the clone with npm ci, pack it, and install the archive in the tool
   consumer. Record actual versions rather than assuming them from ranges.
2. In a new application, run npm init -y. Preview caminte --init --adapter
   sqlite3 --dry-run --force and assert the manifest and directory contents
   remain unchanged. Then run the same initialization without --dry-run.
3. Before any additional npm install, verify the application's caminte, sqlite3
   and underscore directories exist and are not linked. Check the init output
   for nested npm errors; exit status zero alone is insufficient.
4. Run npm install express, caminte --model User name email active:bool and
   caminte --route User, as instructed by README. Verify all five documented
   generated files exist. The documented --force flag was used only to accept
   intentional initialization in the directory containing the new package.json.
5. Execute node lifecycle.cjs from the application root. The unchanged README
   example initializes generated models/relations, checks public model lookup,
   awaits autoupdate, creates/reads/updates a row, starts Express, asserts an HTTP
   200 read of the updated row through the generated router, destroys the row
   and asserts it is absent. Its finally blocks close the server and disconnect
   the schema before printing the success marker.
6. Repeat that exact program twice more in separate processes on the same
   generated SQLite configuration. Require status zero, no termination signal,
   the exact success message and empty stderr on all three runs. No forced
   termination, private-client close, schema polling or startup delay was used.
7. Check the database is nonempty and can be renamed/restored after the runs.
   Verify the independent clone remains clean.

## Observed result

| Item | Result |
|------|--------|
| Environment | Windows x64, Node 20.19.4, npm 10.8.2 |
| CLI | 2.0.0 from the tested checkout archive |
| Development core after npm ci | Published caminte 1.0.0, selected by lockfile |
| Tool consumer / generated application core | Published caminte 1.0.1 in both |
| Application dependencies | sqlite3 6.0.1, Express 5.3.0 |
| Installation and generation commands | All exited zero; required files/dependencies exist |
| Dry-run | No manifest, file or directory changes |
| Documented lifecycle | Three complete runs passed; exact success marker, empty stderr, natural exit |
| Shutdown/file observation | All public disconnect paths completed; database rename/restoration passed |
| Independent clone | Clean git status after the check |
| Recovery attempts | None; the first documented lifecycle run passed |

The archive SHA-256 is
`3ee932e3e81b5e0a354a554f87f7893ef6fc70fa8bd9b09de73f39dc267c5bae`.
The store/CLI release versions were not changed or published by this check.
No product code, generated configuration, API or commands changed. Only this
report and its AGENTS.md link were added to the original repository.

The ordinary application npm install reported 13 dependency advisories
(11 moderate, 2 high) on stdout. They are retained as installation output;
no audit remediation or dependency changes were attempted in this stage.

## Evidence and limits

The enclosing workspace retains the archive, documentation snapshots, manifests
and lockfiles for the clone/tool/application, exact copied lifecycle program,
per-command stdout/stderr/status/duration, command-resolution and reading ledgers,
result metadata and a SQLite snapshot under
`reports/2026-12-16-cli-independent-recheck/`. Its evaluation-path.txt points to
the retained independent clone and generated application. Source inspection was
not used to diagnose or recover from a failure because no recovery was needed.

This is an isolated documentation-only execution in the ongoing session, not a
new blinded agent trial: the assistant retains prior session context. Filesystem
access was constrained by the checking procedure rather than an OS sandbox.
The result establishes the documented SQLite path on Windows/Node 20; it does
not cover other adapters, Node/OS combinations, TypeScript/ESM generation,
long-running signal handling or general AI-agent performance. Natural exit and
public API completion were observed; native close calls were not instrumented.
