# Release preparation — 2026-12-16

Candidate: **caminte-cli 2.0.1**, prepared from base commit `87c9d69`.
Not published or tagged by this stage.

Registry latest was 2.0.0; its gitHead and local/remote v2.0.0 match commit
`86868e9`. Version 2.0.1 and tag v2.0.1 were free at checking. package.json and
both lockfile version entries now say 2.0.1. Dependency resolutions and the
core range ^1.0.0 are unchanged: registry data is bundled, and compatibility with
older published core is retained. Public commands, templates, APIs and engines
are unchanged.

The changelog now assigns the registry/help synchronization, minimal-manifest
initialization fix, packaged documentation and complete generated lifecycle
example to 2.0.1. The model-default test's historical Node <24 condition was
removed, so its instantiation assertions now run on Node 24 as well.

An independent staging clone installed its lockfile without sibling links.
Windows Node 24.21.0 passed lint, registry comparison against the candidate core
and 218 tests with zero pending. The archive passed ordinary clean-consumer checks
on Windows and Linux Node 24.24.0 (Debian trixie): help, minimal-manifest dry-run /
initialization, generation and the exact installed README program's full CRUD,
HTTP route and disconnect. Those ordinary generated applications used published
core 1.0.1.

The separate candidate cohort installed all four prepared archives and core
1.0.2. The CLI then generated a separate application; explicitly installing the
candidate core there also passed the unchanged README lifecycle program.
This is labeled archive compatibility testing, not published-registry validation
of a release that has not happened yet.

Exact archives, hashes, registry/tag records and command output are retained at
`reports/2026-12-16-release-preparation/` in the enclosing workspace. final-archives
contains the final working-tree artifacts, retested on Windows/Linux and together
as a candidate cohort. Clone archive differences were verified as CRLF/LF only;
their separate hashes remain recorded.
Release core
first, then this package and the other consumers. Remote CI and Node 20/22 were
not rerun in this stage. No commits, new tags, push or publication were performed.
