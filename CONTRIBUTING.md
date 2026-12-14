# Contributing to caminte-cli

caminte-cli is its own repository, next to `caminte`, `caminte-generator` and
`connect-caminte`.

## Getting started

Working on the repository needs Node.js 20.19 or newer (the package runs on
Node.js 18 or newer) and npm.

```bash
git clone https://github.com/biggora/caminte-cli.git
cd caminte-cli
npm install
```

## Before you open a pull request

```bash
npm run lint      # ESLint; it must end without an error
npm test          # the end-to-end, the parser, the validator and the security tests
```

The tests generate models into a temporary directory and compare them; a
new option or template gets its test there.

## Code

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
