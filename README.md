[![npm version](https://img.shields.io/npm/v/caminte-cli.svg)](https://www.npmjs.com/package/caminte-cli)
[![npm downloads](https://img.shields.io/npm/dw/caminte-cli.svg)](https://www.npmjs.com/package/caminte-cli)
[![CI](https://img.shields.io/github/actions/workflow/status/biggora/caminte-cli/ci.yml?branch=master)](https://github.com/biggora/caminte-cli/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
# CaminteJS CLI

Scaffolding for projects using the [CaminteJS ORM](https://github.com/biggora/caminte):
models, routes, tests and OpenAPI documents. Use this package when adding
those files to an existing project. To generate a complete Express 5
application, use [caminte-generator](https://github.com/biggora/caminte-generator)
and its `cjs-rest` command instead.

## Usage examples

[caminte-examples](https://github.com/biggora/caminte-examples) provides runnable
applications and usage recipes for the CaminteJS ecosystem. Start with the
[existing Express project recipe](https://github.com/biggora/caminte-examples/blob/main/docs/recipes/caminte-cli.md):
generate a model and routes with `caminte`, mount the router, await schema
initialization and disconnect during shutdown. The recipe includes a complete
server entry point and explains the generated files.

## Installation

    $ npm install -g caminte-cli

Use `caminte` in commands and automation. The legacy alias `cjs` remains
available, but is also registered by caminte-generator. Node.js 18 or newer
is declared by this package; individual database drivers can require newer Node.

### Options

  Usage: caminte [options] [name] [fields]

  Options:

    -h, --help                                output usage information
    -V, --version                             output the version number
    -i, --init                                create structure and config
    -I, --interactive                         launch interactive mode
    -a, --adapter [name]                      database adapter (see adapter list in --help)
    -m, --model <modelname> [fields]          create data model
    -r, --route <routename>                   create data routes
    -c, --crud  <crudname> [fields]           create model and route
    -d, --dump  <dumpfile>                    parse sql dump file
    -t, --tests                               add tests
    -f, --force                               force on non-empty directory
    -n, --dry-run                              preview changes without writing files
    -p, --destination-path <destinationPath>  where models and routes are created
    -w, --swagger                             generate swagger.json
    --typescript                              generate TypeScript models (.ts)
    --esm                                     generate ES6 module syntax
    --json-schema                             generate JSON Schema for models

One action per call; without one, the help is printed.

### Fields

A field is `name:type:default`; the type and the default are optional.

| Type | The property gets |
|------|-------------------|
| `int`, `integer`, `number` | `schema.Number` |
| `double`, `real` | `schema.Real` |
| `bool`, `boolean`, `tiny`, `tinyint` | `schema.Boolean` |
| `str`, `string` (the default) | `schema.String` |
| `text` | `schema.Text` |
| `json` | `schema.Json` |
| `date` | `schema.Date` |

A type that is not in the table is not refused: the property is a
string, as with no type at all (`password:hash` makes a string column).

A default that is a number (`0`, `3.5`) or `true` / `false` is written as
it is; anything else is written as the string it is. With `--json-schema`
a fourth part, `nullable`, lets a property be `null`:
`flag:boolean::nullable`.

### Adapter

The bundled `lib/adapter-registry.json` includes the core's `capabilities`
metadata for runtime, transactions, raw queries and migrations. See the
[core adapter guide](https://github.com/biggora/caminte/blob/master/docs/adapters.md#what-every-adapter-has)
for the field definitions. Metadata does not change generated application APIs.

`--adapter` names the adapter of the project (`-i`) and the driver that
goes into its `package.json`:

| Adapter | Driver |
|---------|--------|
| `sqlite3` (the default), `sqlite` | `sqlite3`; the database is `./db/test.db` |
| `mysql`, `mysqldb`, `mariadb`, legacy `maria` | `mysql2` |
| `postgres`, `postgresql` | `pg` |
| `redis` | `redis` |
| `mongodb`, `mongo` | `mongodb` |
| `mongoose` | `mongoose` |
| `nano`, `couchdb`, `couch` | `nano` |
| `neo4j` | `neo4j-driver` |
| `arango`, `arangodb` | `arangojs` |
| `rethinkdb`, `rethink` | `rethinkdb` |
| `cassandra` | `cassandra-driver` |
| `couchbase` | `couchbase` |
| `firebird` | `node-firebird` |
| `tingodb` | `tingodb`; the database is `./db/test` |
| `riak` | `riak-js` |
| `memory` | No extra driver |

Names and aliases are case-insensitive. Initialization writes canonical names
to `package.json` and new configuration files: `POSTGRESQL` becomes `postgres`,
`arangodb` becomes `arango`, and `mariadb`/legacy `maria` become `mysql`.
An existing `package.json`'s `caminte.adapter` still takes precedence.
Existing configuration files are preserved. `--help` and interactive selection
use the bundled core registry; interactive choices show canonical Node adapters.
`http` is browser-only and produces a warning. Unknown external adapter names
remain accepted with a warning; add their driver dependency manually.

### Usage with Express

[Usage with Express.JS here](https://github.com/biggora/caminte-cli/wiki/Usage-with-express.js)

### Usage with Swagger generated server

[Usage with Swagger Server here](https://github.com/biggora/caminte-cli/wiki/Usage-with-Swagger-Server)


## Quick Start

Run the commands in the directory of the project. `--init` needs a
`package.json` there (`npm init -y` makes one), and runs `npm install` at the
end, which `--dry-run` skips.

The `dependencies`, `devDependencies` and `scripts` sections are optional:
the initializer creates missing sections and adds its dependencies and test
command. Existing application dependencies and unrelated scripts/settings are
retained. Initializing a nonempty directory asks for confirmation;
use `--force` only when the writes are intended.

For a new scratch project, the full sequence is:

```bash
mkdir myproject
cd myproject
npm init -y
caminte --init --adapter sqlite3
npm install express
caminte --model User name email active:bool
caminte --route User
```

The CLI writes scaffolding; your application still mounts and runs the
generated routes. Review generated database settings before starting it.
Use `--dry-run` to preview a command, and reserve `--force` for intentional
overwrites. TypeScript/ESM generation needs a suitable build or loader.

### Generated initialization and shutdown

After the commands above, save this as `lifecycle.cjs` in the project root and
run `node lifecycle.cjs` from that directory. It uses Express, the generated
`models.js`, `database.js`, `models/UserModel.js`, `models/relations.js` and
`routes/users.js` unchanged. The SQLite file is `./db/test.db`; this example
uses the generated development configuration and deletes only the row it creates.

`models.init(app)` returns the app synchronously, with models at
`app.models.User`. The loader also exposes `caminte.schema` and
`caminte.model('User')`. Requiring the loader opens its schema; call init once
for this application. It does not return a readiness promise.

Keep `AUTOUPDATE` unset when explicitly awaiting migrations. Any nonempty
value, including `"false"` or `"0"`, starts the loader's asynchronous autoupdate
without waiting for it. The example disables that path, awaits autoupdate
after registering all models/relations, and only then runs queries or listens.
`autoupdate()` changes tables according to the selected adapter; review the
migration before using this pattern on an existing production database.

```javascript
'use strict';

const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const caminte = require('caminte');

process.env.NODE_ENV = 'development';
delete process.env.AUTOUPDATE;
const app = express();
const models = require('./models');
const schema = caminte.schema;

async function main() {
    let server;
    try {
        models.init(app);
        const User = app.models.User;
        assert.strictEqual(caminte.model('User'), User);
        await schema.autoupdate();

        const created = await User.create({ name: 'Ada', email: 'ada@example.test', active: true });
        const found = await User.findById(created.id);
        assert.equal(found.name, 'Ada');
        assert.equal(Number(found.active), 1); // SQLite can return booleans as 0/1.
        await found.updateAttributes({ name: 'Ada updated', active: false });
        const updated = await User.findById(created.id);
        assert.equal(updated.name, 'Ada updated');
        assert.equal(Number(updated.active), 0);

        app.use(express.json());
        app.use('/users', require('./routes/users'));
        server = app.listen(0, '127.0.0.1');
        await once(server, 'listening');
        const response = await fetch('http://127.0.0.1:' + server.address().port + '/users/' + created.id,
            { headers: { Connection: 'close' } });
        assert.equal(response.status, 200);
        assert.equal((await response.json()).name, 'Ada updated');

        await updated.destroy();
        assert.equal(await User.findById(created.id), null);
    } finally {
        try {
            if (server) {
                await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
            }
        } finally {
            await schema.disconnect();
        }
    }
}

main().then(() => console.log('Generated lifecycle passed.')).catch(err => {
    console.error(err);
    process.exitCode = 1;
});
```

The success message follows CRUD, an HTTP read through the generated router,
and the awaited disconnect. The process exits naturally. In a long-running
application, keep the same startup order; on shutdown, stop accepting requests
and let active requests finish with `server.close()` before disconnecting the
schema. Do not initialize a second schema just to access the generated models.

### Create structure:

    $ caminte -i -a mysql

It creates `models/`, `routes/`, `test/`, `models.js`, `database.js`,
`models/relations.js` and `test/tests.js`, puts `caminte`, `underscore`,
the driver of the adapter and the test tools into `package.json`, and
prints what to add to `app.js`:

    var models = require('./models');
    models.init(app);

`models.js` loads every `models/*Model.js` and calls `schema.autoupdate()`
when the application starts with `AUTOUPDATE` set: that creates the tables
of the models and brings existing ones up to date. It picks `.ts` and
`.mjs` models up as well, which need a build or a loader of their own
before Node can load them. `database.js` holds the settings of the
database per environment.

### Create model:

    $ caminte -m User active:int name email password note:text created:date
    # with tests
    $ caminte -t -m User active:int name email password note:text created:date

The model is `models/UserModel.js`:

```javascript
module.exports = function(schema){
    var User = schema.define('user', {
           active : { type : schema.Number },
           name : { type : schema.String },
           ...
    },{
        });
    // additional methods and validation here
    return User;
};
```

With `--typescript` it is `models/UserModel.ts`, with an interface of the
properties; with `--esm` it is `models/UserModel.mjs`; with `--json-schema`
a `models/User.schema.json` is written next to it.

### Create model and routes:

    $ caminte -c Post published:bool title content:text created:date
    # with tests
    $ caminte -t -c User active:int name email password note:text created:date

### Create model and routes from SQL dump:

    $ caminte -d dumpfile.sql

A dump of MySQL, MariaDB, PostgreSQL or SQLite: every `CREATE TABLE` gives
a model and a route, with the primary keys and the indexes of the table.

### Routes

will provide the following routes, relative to where the router is
mounted (`app.use('/users', users)`):

    method        route                    action
    ------------------------------------------------------------
    GET           /:table                  index
    GET           /:table/count            count
    GET           /:table/new              new
    GET           /:table/:id              show
    POST          /:table                  create
    PUT           /:table/:id              update
    DELETE        /:table/:id              destroy
    DELETE        /:table/truncate         truncate

`index` takes `skip` and `limit` from the query string; `truncate` deletes
every record of the model. An error is answered with
`{ statusCode, error, message }`. The route needs `express`, `caminte` and
`underscore`.

### Directory structure

On initialization directories tree generated, like that:

    .
    |
    |-- models
    |   |-- UserModel.js
    |   |-- User.schema.json      # with --json-schema
    |   `-- relations.js
    |-- routes
    |   |-- users.js
    |   `-- ...
    |-- test
    |   |-- model
    |   |   |-- user.js           # with -t
    |   |   `-- ...
    |   |-- route
    |   |   |-- user.js           # with -t
    |   |   `-- ...
    |   |-- unit
    |   |   |-- user.js           # with -t
    |   |   `-- ...
    |   `-- tests.js
    |-- db                        # with -a sqlite3 or tingodb
    |-- models.js
    |-- database.js
    `-- package.json

### Tests

`-t` writes a unit, a model and a route test per model. They need the
tools `--init` puts into `package.json` (mocha, should, supertest, nyc)
and the project's `models.js`.

### Create swagger.json file:

    $ caminte -w

Writes `swagger.json`, an OpenAPI 3.0 document of every model in
`models/`: a schema per model, and the paths of the routes above.

### Other options

    $ caminte -n -m User name email      # --dry-run: prints the files, writes nothing
    $ caminte -f -m User name email      # --force: overwrites an existing model
    $ caminte -p ./src -m User name      # --destination-path: another directory (relative)
    $ caminte -I                         # --interactive: answers prompts instead of options

A name that comes from the command line (a model name, a field name, a
path, a name read from a dump) is checked before it reaches a file path
or generated code, and a bad one is refused with a message.

### CaminteJS ORM db adapters:
    memory, mysql, mariadb, postgres, sqlite3, firebird, mongodb, mongoose, redis,
    nano (CouchDB), couchbase, rethinkdb, neo4j, arango (ArangoDB), cassandra, tingodb, riak, http

<table>
    <tr>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/memory.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/mongodb.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/mysql.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/postgresql.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/sqlite.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/mariadb.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/firebird.png"/></td>
    </tr>
    <tr>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/couchdb.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/rethinkdb.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/redis.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/tingodb.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/neo4j.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/arangodb.png"/></td>
      <td><img width="100" src="https://github.com/biggora/caminte/raw/master/media/cassandra.png"/></td>
    </tr>
</table>


## CaminteJS Ecosystem

- [caminte](https://github.com/biggora/caminte) - Core cross-database ORM for Node.js
- [caminte-generator](https://github.com/biggora/caminte-generator) - RESTful Express 5 application generator
- [connect-caminte](https://github.com/biggora/connect-caminte) - Cross-db session store for Connect and Express

### Recommended extensions

- [TrinteJS](http://www.trintejs.com/) - JavaScript MVC Framework for Node.JS
- [2CO](https://github.com/biggora/2co) - Node.js adapter for 2checkout API payment gateway

## Contributing

The tests, lint, local-core setup and file map are in
[CONTRIBUTING.md](./CONTRIBUTING.md)
and [AGENTS.md](https://github.com/biggora/caminte-cli/blob/master/AGENTS.md); what changed is in
[CHANGELOG.md](./CHANGELOG.md).

## License

(The MIT License)

Copyright (c) 2014 Alexey Gordeyev &lt;aleksej@gordejev.lv&gt;

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Resources

- Visit the [author website](http://www.gordejev.lv).
- Follow [@biggora](https://twitter.com/#!/biggora) on Twitter for updates.
- Report issues on the [github issues](https://github.com/biggora/caminte-cli/issues) page.
