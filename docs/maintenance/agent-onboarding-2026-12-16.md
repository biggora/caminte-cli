# Agent onboarding evaluation — 2026-12-16

Evaluated commit: `6f09df736edea72cdd28e0f305031fc7698952fe`.
Result: **functional success with source-assisted lifecycle discovery**.

A fresh-context agent used an independent local clone, normal `npm ci`, and
an actual packed archive installed into a separate tool consumer. The README
identified the `caminte` executable, initialization/model/route options, field
syntax and Express prerequisite.

In an application initially containing only name/version in package.json,
the agent asserted an unchanged forced dry-run, completed SQLite initialization,
generated Widget and its route, checked route syntax/loading, and executed
asserted CRUD through the generated model. Existing generated code and
configuration were not changed. SQLite was explicitly disconnected. The
coordinator independently reran the functional harness successfully.

The documentation did not fully explain how generated models/schema are
exposed, when startup is complete, or how to await migration and close the
connection. After recording this blocker, the agent inspected generated
models.js/database.js/model/route files, then lifecycle excerpts of the
installed core. Consumer glue calls models.init(app), awaits the exposed
schema's autoupdate, performs CRUD and awaits disconnect. This is not a
documentation-only completion.

One evaluator error is preserved: noninteractive preview/init initially
reached the documented confirmation prompt and exited 0 without scaffolding.
The first harness omitted an assertion. A new minimal project used the
documented --force option and explicit file/dependency assertions. This was
not classified as a package defect. Process exit code alone was insufficient
evidence of initialization.

Environment: Windows x64, Node 20.19.4/npm 10.8.2; CLI 2.0.0 from the local
archive, locked development core 1.0.0, installed application core 1.0.1 from
npm, sqlite3 6.0.1 and Express 5.3.0. No sibling override, link or dependency
patch was used. npm advisories remain in raw logs.

Recommended follow-up: a self-contained consumer recipe for generated-model
access, awaited readiness and shutdown. Installed published core documentation
also lacked the newer bundled guides; current checkout documentation and
published transitive documentation are different delivery surfaces.

The evaluation checkout stayed clean; public API and commands were unchanged.
Only this dated report was added to the original repository. Exact task,
failed and successful attempts, logs, archive, generated consumers and runnable
harness are retained locally under
`reports/2026-12-16-agent-onboarding/caminte-cli/` in the enclosing workspace.
They are outside this repository/npm archive. This is one current-state trial,
not a statistical agent comparison or a full database/Node matrix.
