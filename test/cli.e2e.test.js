/**
 * End-to-end CLI tests.
 *
 * Spawns bin/caminte as a child process inside a temp project directory and
 * asserts on generated files, exit codes and output. Generated .js files are
 * verified with `node --check`, generated JSON is parsed.
 */

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var child_process = require('child_process');
var spawnSync = child_process.spawnSync;
var spawn = child_process.spawn;

var BIN = path.resolve(__dirname, '..', 'bin', 'caminte');
var PKG = require('../package.json');

var tempDirs = [];

/**
 * Create a fresh temp project directory (under the OS temp dir).
 */
function makeProject(extraFiles) {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caminte-cli-e2e-'));
    tempDirs.push(dir);
    if (extraFiles) {
        Object.keys(extraFiles).forEach(function (name) {
            var target = path.join(dir, name);
            fs.mkdirSync(path.dirname(target), { recursive: true });
            fs.writeFileSync(target, extraFiles[name]);
        });
    }
    return dir;
}

/**
 * Run the CLI synchronously.
 */
function runCli(args, options) {
    options = options || {};
    var res = spawnSync(process.execPath, [BIN].concat(args), {
        cwd: options.cwd,
        input: options.input !== undefined ? options.input : '',
        encoding: 'utf8',
        timeout: 60000,
        env: options.env || process.env
    });
    // normalize: spawnSync returns null status on signal/timeout
    if (res.status === null) {
        res.status = -1;
    }
    return res;
}

/**
 * Assert that a generated .js file passes `node --check`.
 */
function assertValidJs(filePath) {
    var res = spawnSync(process.execPath, ['--check', filePath], { encoding: 'utf8', timeout: 30000 });
    assert.strictEqual(res.status, 0,
        'node --check failed for ' + filePath + ':\n' + res.stdout + res.stderr);
}

/**
 * Run the CLI asynchronously with answers fed to stdin on a schedule
 * (interactive mode prompts need time between answers when stdin is a pipe).
 */
function runCliInteractive(args, answers, cwd, answerDelay) {
    answerDelay = answerDelay || 500;
    return new Promise(function (resolve) {
        var child = spawn(process.execPath, [BIN].concat(args), { cwd: cwd, env: process.env });
        var stdout = '', stderr = '';
        child.stdout.on('data', function (d) { stdout += d; });
        child.stderr.on('data', function (d) { stderr += d; });
        var i = 0;
        function feed() {
            if (i < answers.length) {
                try {
                    child.stdin.write(answers[i]);
                } catch (e) { /* stream may already be gone */ }
                i++;
                setTimeout(feed, answerDelay);
            } else {
                setTimeout(function () {
                    try { child.stdin.end(); } catch (e) { /* noop */ }
                }, 2500);
            }
        }
        var timer = setTimeout(function () {
            try { child.kill(); } catch (e) { /* noop */ }
        }, 30000);
        child.on('exit', function (code) {
            clearTimeout(timer);
            resolve({ status: code === null ? -1 : code, stdout: stdout, stderr: stderr });
        });
        setTimeout(feed, 400);
    });
}

/**
 * Create a stub `npm` executable dir so that `--init` does not perform a real
 * (slow, network-bound) npm install during tests.
 */
function makeNpmStub(projectDir) {
    var stubDir = path.join(projectDir, 'npm-stub');
    fs.mkdirSync(stubDir, { recursive: true });
    // Windows: cmd.exe resolves npm.cmd
    fs.writeFileSync(path.join(stubDir, 'npm.cmd'), '@echo off\r\necho %*>"%~dp0npm.invoked"\r\nexit /b 0\r\n');
    // POSIX
    var sh = path.join(stubDir, 'npm');
    fs.writeFileSync(sh, '#!/bin/sh\nprintf "%s\\n" "$*" > "$0.invoked"\nexit 0\n');
    try {
        fs.chmodSync(sh, 0o755);
    } catch (e) { /* best effort on Windows */ }
    return stubDir;
}

var MINIMAL_PKG = JSON.stringify({
    name: 'scaffold-test',
    version: '1.0.0',
    dependencies: {},
    scripts: {}
}, null, 2);

describe('caminte CLI end-to-end', function () {
    this.timeout(60000);

    afterEach(function () {
        while (tempDirs.length) {
            var dir = tempDirs.pop();
            try {
                fs.rmSync(dir, { recursive: true, force: true });
            } catch (e) { /* best effort cleanup */ }
        }
    });

    describe('basics', function () {
        it('lists core names, aliases and drivers in help', function () {
            var help = runCli(['--help']);
            ['postgresql', 'arangodb', 'mysqldb', 'sqlite', 'couch', 'rethink', 'maria', 'mysql2', 'riak-js'].forEach(function (name) {
                assert.ok(help.stdout.includes(name), name + ' missing from help');
            });
            assert.match(help.stdout, /http.*browser/i);
        });
        it('--version prints the package version and exits 0', function () {
            var res = runCli(['--version']);
            assert.strictEqual(res.status, 0, res.stderr);
            assert.ok(res.stdout.indexOf(PKG.version) !== -1,
                'expected version ' + PKG.version + ' in: ' + res.stdout);
        });

        it('prints help when no action is given', function () {
            var res = runCli([]);
            assert.strictEqual(res.status, 0);
            assert.ok(res.stdout.indexOf('Options') !== -1 || res.stdout.indexOf('Usage') !== -1);
        });
    });

    describe('-m (model generation)', function () {
        it('generates a valid CommonJS model from field args', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Task', 'name:string', 'email:string', 'active:boolean', 'created:date'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var modelFile = path.join(dir, 'models', 'TaskModel.js');
            assert.ok(fs.existsSync(modelFile), 'model file missing');
            assertValidJs(modelFile);

            var content = fs.readFileSync(modelFile, 'utf8');
            assert.ok(content.indexOf("schema.define('task'") !== -1, 'schema.define missing');
            assert.ok(content.indexOf('name : { type : schema.String }') !== -1);
            assert.ok(content.indexOf('email : { type : schema.String }') !== -1);
            assert.ok(content.indexOf('active : { type : schema.Boolean }') !== -1);
            assert.ok(content.indexOf('created : { type : schema.Date }') !== -1);
            assert.ok(content.indexOf('schema.Buffer') === -1, 'must never emit schema.Buffer');
        });

        it('rejects invalid model names with a clear error and non-zero exit', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'select', 'name:string'], { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Invalid model name') !== -1, res.stderr);
            assert.ok(!fs.existsSync(path.join(dir, 'models')), 'must not write anything');
        });

        it('rejects invalid field names with a clear error and non-zero exit', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'User', 'name;drop:string'], { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Invalid field name') !== -1, res.stderr);
        });

        it('writes a default a model can load: a word as a string, a number and a boolean as they are', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Task', 'name:string:todo', 'active:boolean:true',
                'priority:int:0', 'ratio:double:3.5'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var modelFile = path.join(dir, 'models', 'TaskModel.js');
            assertValidJs(modelFile);
            var content = fs.readFileSync(modelFile, 'utf8');
            assert.ok(content.indexOf('name : { type : schema.String, default : "todo" }') !== -1,
                'a word that is not a number or a boolean has to be quoted:\n' + content);

            // the model defines and instantiates: a bare `todo` was a
            // ReferenceError on the first `new Task()`. The caminte the
            // repository depends on is the published 0.4.1, which does not
            // run on Node.js 24 (`util.isError` is gone there)
            if (Number(process.versions.node.split('.')[0]) < 24) {
                var caminte = require('caminte');
                var Task = require(modelFile)(new caminte.Schema('memory'));
                var blank = new Task();
                assert.strictEqual(blank.name, 'todo');
                assert.strictEqual(blank.active, true);
                assert.strictEqual(blank.priority, 0);
                assert.strictEqual(blank.ratio, 3.5);
            }
        });
    });

    describe('-r (route generation)', function () {
        it('generates a valid route file', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-r', 'users'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var routeFile = path.join(dir, 'routes', 'users.js');
            assert.ok(fs.existsSync(routeFile), 'route file missing');
            assertValidJs(routeFile);
            var content = fs.readFileSync(routeFile, 'utf8');
            assert.ok(content.indexOf('router.get') !== -1, 'router missing');
            // every module the route requires is one the project installs:
            // it used to need `boom`, which `--init` does not add
            assert.ok(content.indexOf("require('boom')") === -1, 'the route must not need boom');
            assert.ok(content.indexOf('boom.') === -1, 'the route must not use boom');
        });

        it('rejects invalid route names with a clear error and non-zero exit', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-r', 'users;drop'], { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Invalid route name') !== -1, res.stderr);
            assert.ok(!fs.existsSync(path.join(dir, 'routes')), 'must not write anything');
        });
    });

    describe('-c (crud generation)', function () {
        it('generates model, route and tests with -c ... -t', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-c', 'post', 'name:string', '-t'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var routeFile = path.join(dir, 'routes', 'posts.js');
            var modelFile = path.join(dir, 'models', 'PostModel.js');
            assert.ok(fs.existsSync(routeFile), 'route file missing');
            assert.ok(fs.existsSync(modelFile), 'model file missing');
            assert.ok(fs.existsSync(path.join(dir, 'test', 'route', 'post.js')), 'route test missing');
            assert.ok(fs.existsSync(path.join(dir, 'test', 'unit', 'post.js')), 'unit test missing');
            assert.ok(fs.existsSync(path.join(dir, 'test', 'model', 'post.js')), 'model test missing');

            [routeFile, modelFile,
                path.join(dir, 'test', 'route', 'post.js'),
                path.join(dir, 'test', 'unit', 'post.js'),
                path.join(dir, 'test', 'model', 'post.js')
            ].forEach(assertValidJs);
        });
    });

    describe('-w (swagger/OpenAPI generation)', function () {
        it('generates a valid OpenAPI 3.0.3 document from models', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Task', 'name:string', 'active:boolean'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            res = runCli(['-w'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var swaggerFile = path.join(dir, 'swagger.json');
            assert.ok(fs.existsSync(swaggerFile), 'swagger.json missing');
            var spec = JSON.parse(fs.readFileSync(swaggerFile, 'utf8'));
            assert.strictEqual(spec.openapi, '3.0.3');
            assert.ok(spec.components.schemas.Task, 'Task schema missing');
            assert.ok(spec.paths['/tasks'], 'paths for tasks missing');
        });

        it('fails with a clear error when models/ does not exist', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-w'], { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Models directory not found') !== -1, res.stderr);
        });
    });

    describe('--typescript', function () {
        it('generates a .ts model', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Task', 'name:string', 'active:boolean', '--typescript'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var tsFile = path.join(dir, 'models', 'TaskModel.ts');
            assert.ok(fs.existsSync(tsFile), 'TS model missing');
            var content = fs.readFileSync(tsFile, 'utf8');
            assert.ok(content.indexOf('interface ITask') !== -1, 'interface missing');
            assert.ok(content.indexOf('name?: string;') !== -1, 'field name missing');
            assert.ok(content.indexOf('active?: boolean;') !== -1, 'field active missing');
            assert.ok(content.indexOf('export default function defineTask') !== -1, 'define fn missing');
        });

        it('validates TS field names the same way as JS', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Task', 'name:string', 'drop;table:string', '--typescript'], { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Invalid field name') !== -1, res.stderr);
        });
    });

    describe('--esm', function () {
        it('generates an ES module model', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Log', 'level:string', '--esm'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var mjsFile = path.join(dir, 'models', 'LogModel.mjs');
            assert.ok(fs.existsSync(mjsFile), 'ESM model missing');
            var content = fs.readFileSync(mjsFile, 'utf8');
            assert.ok(content.indexOf('export default function defineLog') !== -1, 'export default missing');
        });
    });

    describe('--json-schema', function () {
        it('generates a schema with typed defaults and non-nullable required fields', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Post', 'title:string', 'rating:double:3.5',
                'deleted:boolean:0', 'views:int:0', 'flag:boolean::nullable', '--json-schema'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var schemaFile = path.join(dir, 'models', 'Post.schema.json');
            assert.ok(fs.existsSync(schemaFile), 'json schema missing');
            var schema = JSON.parse(fs.readFileSync(schemaFile, 'utf8'));

            // typed defaults: no string-coerced values
            assert.strictEqual(schema.properties.rating.default, 3.5);
            assert.strictEqual(schema.properties.deleted.default, false);
            assert.strictEqual(schema.properties.views.default, 0);

            // only non-nullable fields without defaults are required
            assert.deepStrictEqual(schema.required, ['title']);

            // nullable field allows null via type array (draft 2020-12)
            assert.deepStrictEqual(schema.properties.flag.type, ['boolean', 'null']);
        });

        it('rejects invalid field names in JSON Schema generation', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Task', 'name:string', "evil'quote:string", '--json-schema'], { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Invalid field name') !== -1, res.stderr);
        });
    });

    describe('--dry-run', function () {
        it('writes nothing for model generation', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['-m', 'Task', 'name:string', '--dry-run'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);
            assert.ok(res.stdout.indexOf('[dry-run] would create') !== -1, res.stdout);
            assert.ok(!fs.existsSync(path.join(dir, 'models')), 'models dir must not exist');
        });

        it('writes nothing for swagger generation', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            runCli(['-m', 'Task', 'name:string'], { cwd: dir });
            var res = runCli(['-w', '--dry-run'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);
            assert.ok(res.stdout.indexOf('[dry-run] would create') !== -1, res.stdout);
            assert.ok(!fs.existsSync(path.join(dir, 'swagger.json')), 'swagger.json must not exist');
        });

        ['sqlite3', 'POSTGRESQL'].forEach(function (adapter) {
            it('does not run npm install or change files for --init --dry-run with ' + adapter, function () {
                var dir = makeProject({ 'package.json': MINIMAL_PKG });
                var before = fs.readFileSync(path.join(dir, 'package.json'), 'utf8');
                var res = runCli(['--init', '--adapter', adapter, '--dry-run', '-f'], { cwd: dir });
                assert.strictEqual(res.status, 0, res.stderr);
                assert.ok(res.stdout.indexOf('[dry-run] would run') !== -1, 'npm install must be skipped: ' + res.stdout);
                assert.ok(res.stdout.indexOf('npm install') !== -1, res.stdout);
                assert.strictEqual(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'), before,
                    'package.json must not be modified');
                assert.ok(!fs.existsSync(path.join(dir, 'models.js')), 'models.js must not exist');
                assert.ok(!fs.existsSync(path.join(dir, 'database.js')), 'database.js must not exist');
            });
        });
    });

    describe('--dump', function () {
        var DUMP_SQL = [
            'CREATE TABLE `blog_posts` (',
            '  `id` int(11) NOT NULL AUTO_INCREMENT,',
            '  `title` varchar(255) NOT NULL,',
            '  `image` blob,',
            '  `meta` json,',
            '  PRIMARY KEY (`id`)',
            ');'
        ].join('\n');

        it('generates models and routes from a SQL dump (Blob/JSON types)', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG, 'dump.sql': DUMP_SQL });
            var res = runCli(['--dump', 'dump.sql'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var modelFile = path.join(dir, 'models', 'BlogPosts.js');
            var routeFile = path.join(dir, 'routes', 'BlogPosts.js');
            assert.ok(fs.existsSync(modelFile), 'dump model missing');
            assert.ok(fs.existsSync(routeFile), 'dump route missing');
            assertValidJs(modelFile);
            assertValidJs(routeFile);

            var content = fs.readFileSync(modelFile, 'utf8');
            assert.ok(content.indexOf('image: { type: schema.Blob') !== -1,
                'blob column must map to schema.Blob:\n' + content);
            assert.ok(content.indexOf('schema.Buffer') === -1, 'must never emit schema.Buffer');
            assert.ok(content.indexOf('meta: { type: schema.JSON') !== -1, 'json column must map to schema.JSON');
        });

        it('generates valid JS when a dumped table has KEY indexes and an id primary key', function () {
            var indexedSql = [
                'CREATE TABLE IF NOT EXISTS `platforms_locations` (',
                '  `id` int(11) NOT NULL AUTO_INCREMENT,',
                '  `platform_id` int(11) NOT NULL,',
                '  `parent_id` int(11) NOT NULL,',
                '  `external_id` varchar(255) NOT NULL,',
                '  `name` varchar(255) NOT NULL,',
                '  `is_active` tinyint(1) NOT NULL DEFAULT \'1\',',
                '  PRIMARY KEY (`id`),',
                '  KEY `FK_platforms_locations_platforms` (`platform_id`),',
                '  CONSTRAINT `FK_platforms_locations_platforms` FOREIGN KEY (`platform_id`) REFERENCES `platforms` (`id`) ON UPDATE CASCADE',
                ') ENGINE=InnoDB AUTO_INCREMENT=384 DEFAULT CHARSET=utf8;'
            ].join('\n');
            var dir = makeProject({ 'package.json': MINIMAL_PKG, 'dump.sql': indexedSql });
            var res = runCli(['--dump', 'dump.sql'], { cwd: dir });
            assert.strictEqual(res.status, 0, res.stderr);

            var modelFile = path.join(dir, 'models', 'PlatformsLocations.js');
            var routeFile = path.join(dir, 'routes', 'PlatformsLocations.js');
            assert.ok(fs.existsSync(modelFile), 'dump model missing');
            assert.ok(fs.existsSync(routeFile), 'dump route missing');
            assertValidJs(modelFile);
            assertValidJs(routeFile);

            var content = fs.readFileSync(modelFile, 'utf8');
            assert.ok(content.indexOf("'FK_platforms_locations_platforms'") !== -1,
                'KEY index must be emitted:\n' + content);
            assert.ok(content.indexOf('columns: \'platform_id\'') !== -1,
                'index columns must be emitted:\n' + content);
        });

        it('rejects dump tables with invalid model names', function () {
            var badSql = 'CREATE TABLE `select` (\n  `id` int(11) NOT NULL AUTO_INCREMENT\n);';
            var dir = makeProject({ 'package.json': MINIMAL_PKG, 'bad.sql': badSql });
            var res = runCli(['--dump', 'bad.sql'], { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Invalid model name') !== -1, res.stderr);
        });
    });

    describe('--init', function () {
        [
            ['empty package', {}],
            ['metadata only', { name: 'bare-project', version: '1.0.0', private: true }],
            ['scripts only', { scripts: { start: 'node app.js', test: 'previous-test' } }],
            ['dependencies only', { dependencies: { express: '^4.21.0', underscore: '^1.13.7' } }],
            ['devDependencies only', { devDependencies: { typescript: '^5.0.0' } }],
            ['existing maps', { name: 'existing-project', config: { retained: true },
                dependencies: { express: '^4.21.0', underscore: '^1.13.7' },
                devDependencies: { typescript: '^5.0.0' },
                scripts: { start: 'node app.js', test: 'previous-test' } }]
        ].forEach(function (entry) {
            [false, true].forEach(function (dryRun) {
                it('handles ' + entry[0] + ' during ' + (dryRun ? '--init --dry-run' : '--init'), function () {
                    var original = JSON.stringify(entry[1], null, 2) + '\n';
                    var dir = makeProject({ 'package.json': original });
                    var stubDir = makeNpmStub(dir);
                    var before = fs.readdirSync(dir).sort();
                    var stubBefore = fs.readdirSync(stubDir).sort();
                    var env = Object.assign({}, process.env);
                    env.PATH = stubDir + path.delimiter + env.PATH;
                    env.Path = stubDir + path.delimiter + (env.Path || env.PATH);
                    var args = ['--init', '-f'];
                    if (dryRun) { args.push('--dry-run'); }
                    var res = runCli(args, { cwd: dir, env: env });
                    assert.equal(res.status, 0, res.stdout + res.stderr);
                    var invocation = path.join(stubDir, 'npm.invoked');
                    if (dryRun) {
                        assert.equal(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'), original);
                        assert.deepEqual(fs.readdirSync(dir).sort(), before);
                        assert.deepEqual(fs.readdirSync(stubDir).sort(), stubBefore);
                        assert.equal(fs.existsSync(invocation), false, 'dry-run must not invoke npm');
                        assert.match(res.stdout, /\[dry-run\] would run.*npm install/);
                        return;
                    }
                    assert.equal(fs.readFileSync(invocation, 'utf8').trim(), 'install --save-dev');
                    var out = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
                    assert.equal(out.dependencies.caminte, '^1.0.0');
                    assert.equal(out.dependencies.sqlite3, '^6.0.1');
                    assert.ok(out.dependencies.underscore);
                    assert.equal(out.devDependencies.mocha, '^10.7.0');
                    assert.equal(out.scripts.test, 'mocha -r should -R spec');
                    assert.equal(out.caminte.adapter, 'sqlite3');
                    ['models.js', 'database.js', 'models/relations.js', 'test/tests.js'].forEach(function (file) {
                        assert.ok(fs.existsSync(path.join(dir, file)), file);
                    });
                    assert.equal(require(path.join(dir, 'database.js')).development.driver, 'sqlite3');
                    Object.keys(entry[1]).forEach(function (key) {
                        if (!['dependencies', 'devDependencies', 'scripts'].includes(key)) {
                            assert.deepEqual(out[key], entry[1][key]);
                        }
                    });
                    ['dependencies', 'devDependencies', 'scripts'].forEach(function (section) {
                        Object.keys(entry[1][section] || {}).forEach(function (key) {
                            if (section !== 'scripts' || key !== 'test') {
                                assert.equal(out[section][key], entry[1][section][key], section + '.' + key);
                            }
                        });
                    });
                });
            });
        });

        it('scaffolds a project with modern dependencies', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var stubDir = makeNpmStub(dir);
            var env = Object.assign({}, process.env);
            env.PATH = stubDir + path.delimiter + env.PATH;
            env.Path = stubDir + path.delimiter + (env.Path || env.PATH);

            var res = runCli(['--init', '--adapter', 'sqlite3', '-f'], { cwd: dir, env: env });
            assert.strictEqual(res.status, 0, res.stderr);

            // structure
            assert.ok(fs.existsSync(path.join(dir, 'models', 'relations.js')), 'models/relations.js missing');
            assert.ok(fs.existsSync(path.join(dir, 'test', 'tests.js')), 'test/tests.js missing');
            assert.ok(fs.existsSync(path.join(dir, 'models.js')), 'models.js missing');
            assert.ok(fs.existsSync(path.join(dir, 'database.js')), 'database.js missing');
            assert.ok(fs.existsSync(path.join(dir, 'db')), 'db dir missing for sqlite3');

            // generated JS is syntactically valid
            [path.join(dir, 'models.js'),
                path.join(dir, 'database.js'),
                path.join(dir, 'models', 'relations.js'),
                path.join(dir, 'test', 'tests.js')
            ].forEach(assertValidJs);

            var pkgOut = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
            // modern runtime deps
            assert.strictEqual(pkgOut.dependencies.caminte, '^1.0.0');
            assert.strictEqual(pkgOut.dependencies.sqlite3, '^6.0.1');
            assert.ok(pkgOut.dependencies.underscore, 'underscore missing');
            // modern dev deps
            assert.strictEqual(pkgOut.devDependencies.mocha, '^10.7.0');
            assert.ok(pkgOut.devDependencies.nyc, 'nyc missing');
            assert.ok(pkgOut.devDependencies.eslint, 'eslint missing');
            assert.ok(pkgOut.devDependencies.should, 'should missing');
            assert.ok(pkgOut.devDependencies.supertest, 'supertest missing');
            // obsolete deps must not be scaffolded
            ['jshint', 'istanbul', 'boom'].forEach(function (bad) {
                assert.ok(!pkgOut.devDependencies[bad], bad + ' must not be scaffolded');
                assert.ok(!pkgOut.dependencies[bad], bad + ' must not be scaffolded');
            });
            // no wildcard/latest versions anywhere
            var allDeps = JSON.stringify([pkgOut.dependencies, pkgOut.devDependencies]);
            assert.ok(allDeps.indexOf('"*"') === -1, 'no "*" version ranges allowed: ' + allDeps);
            Object.keys(pkgOut.dependencies).forEach(function (d) {
                assert.ok(pkgOut.dependencies[d] !== '*', d + ' must not be "*"');
                assert.ok(!/latest/i.test(pkgOut.dependencies[d]), d + ' must not use a latest tag');
            });

            // adapter config
            assert.strictEqual(pkgOut.caminte.adapter, 'sqlite3');
            var databaseJs = fs.readFileSync(path.join(dir, 'database.js'), 'utf8');
            assert.ok(databaseJs.indexOf('sqlite3') !== -1,
                'database.js must reference the sqlite3 driver');

            // models.js passes app.models to relations()
            var modelsJs = fs.readFileSync(path.join(dir, 'models.js'), 'utf8');
            assert.ok(modelsJs.indexOf('module.exports.relations(app.models)') !== -1,
                'models.js must pass app.models to relations():\n' + modelsJs);
        });

        it('aligns adapter dependencies with the modern drivers', function () {
            var cases = [
                ['mysql', 'mysql2', '^3.26.6'],
                ['mariadb', 'mysql2', '^3.26.6'],
                ['postgres', 'pg', '^8.23.1'],
                ['mongo', 'mongodb', '^7.10.0'],
                ['mongoose', 'mongoose', '^9.13.4'],
                ['redis', 'redis', '^6.4.0'],
                ['neo4j', 'neo4j-driver', '^6.3.2'],
                ['nano', 'nano', '^10.1.4'],
                ['couchdb', 'nano', '^10.1.4'],
                ['arango', 'arangojs', '^10.7.0'],
                ['rethinkdb', 'rethinkdb', '^2.4.0'],
                ['firebird', 'node-firebird', '^2.27.1'],
                ['cassandra', 'cassandra-driver', '^4.10.0'],
                ['couchbase', 'couchbase', '^4.8.0'],
                ['tingodb', 'tingodb', '^0.6.1']
            ];
            cases.forEach(function (testCase) {
                var adapter = testCase[0], dep = testCase[1], version = testCase[2];
                var dir = makeProject({ 'package.json': MINIMAL_PKG });
                var stubDir = makeNpmStub(dir);
                var env = Object.assign({}, process.env);
                env.PATH = stubDir + path.delimiter + env.PATH;
                env.Path = stubDir + path.delimiter + (env.Path || env.PATH);

                var res = runCli(['--init', '--adapter', adapter, '-f'], { cwd: dir, env: env });
                assert.strictEqual(res.status, 0, adapter + ': ' + res.stderr);
                var pkgOut = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
                assert.strictEqual(pkgOut.dependencies[dep], version,
                    adapter + ' must scaffold ' + dep + '@' + version + ', got: ' + JSON.stringify(pkgOut.dependencies));
            });
        });

        [
            ['POSTGRESQL', 'postgres', 'pg'], ['ARANGODB', 'arango', 'arangojs'],
            ['mysqldb', 'mysql', 'mysql2'], ['maria', 'mysql', 'mysql2'],
            ['SQLITE', 'sqlite3', 'sqlite3'], ['couch', 'nano', 'nano'],
            ['rethink', 'rethinkdb', 'rethinkdb'], ['memory', 'memory', null],
            ['riak', 'riak', 'riak-js']
        ].forEach(function (entry) {
            it('initializes canonical configuration for ' + entry[0], function () {
                var dir = makeProject({ 'package.json': MINIMAL_PKG });
                var stub = makeNpmStub(dir);
                var env = Object.assign({}, process.env);
                env.PATH = stub + path.delimiter + env.PATH;
                env.Path = stub + path.delimiter + (env.Path || env.PATH);
                var res = runCli(['--init', '--adapter', entry[0], '-f'], { cwd: dir, env: env });
                assert.equal(res.status, 0, res.stderr);
                var out = JSON.parse(fs.readFileSync(path.join(dir, 'package.json')));
                assert.equal(out.caminte.adapter, entry[1]);
                assert.equal(require(path.join(dir, 'database.js')).development.driver, entry[1]);
                if (entry[2]) { assert.ok(out.dependencies[entry[2]]); }
                else { assert.deepEqual(Object.keys(out.dependencies).sort(), ['caminte', 'underscore']); }
                assert.ok(!res.stdout.includes('unknown adapter'), res.stdout);
                if (entry[1] === 'rethinkdb') {
                    ['moment', 'async', 'generic-pool'].forEach(function (name) { assert.equal(out.dependencies[name], undefined); });
                }
            });
        });

        it('normalizes the adapter stored in package.json before the command default', function () {
            var pkg = JSON.parse(MINIMAL_PKG);
            pkg.caminte = { adapter: 'POSTGRESQL' };
            var dir = makeProject({ 'package.json': JSON.stringify(pkg) });
            var stub = makeNpmStub(dir);
            var env = Object.assign({}, process.env, { PATH: stub + path.delimiter + process.env.PATH });
            env.Path = env.PATH;
            assert.equal(runCli(['--init', '-f'], { cwd: dir, env: env }).status, 0);
            assert.equal(require(path.join(dir, 'database.js')).development.driver, 'postgres');
        });

        ['custom-adapter', 'http'].forEach(function (adapter) {
            it('preserves warning-only initialization for ' + adapter, function () {
                var dir = makeProject({ 'package.json': MINIMAL_PKG });
                var stub = makeNpmStub(dir);
                var env = Object.assign({}, process.env, { PATH: stub + path.delimiter + process.env.PATH });
                env.Path = env.PATH;
                var res = runCli(['--init', '--adapter', adapter, '-f'], { cwd: dir, env: env });
                assert.equal(res.status, 0, res.stderr);
                assert.match(res.stdout, adapter === 'http' ? /browser-only/ : /unknown adapter/);
                assert.equal(require(path.join(dir, 'database.js')).development.driver, adapter);
                var dependencies = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'))).dependencies;
                assert.deepEqual(Object.keys(dependencies).sort(), ['caminte', 'underscore']);
            });
        });

        it('rejects absolute destination paths', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            var res = runCli(['--init', '-f', '--destination-path', path.join(dir, 'elsewhere')],
                { cwd: dir });
            assert.notStrictEqual(res.status, 0, 'expected non-zero exit');
            assert.ok(res.stderr.indexOf('Invalid destination path') !== -1, res.stderr);
        });
    });

    describe('--interactive (stdin-driven)', function () {
        it('runs the init action with piped answers and honors --dry-run', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            // [Enter]=init, [Enter]=path default, [Enter]=adapter default,
            // [Enter]=tests default, "y"=confirm non-empty dir
            return runCliInteractive(['--interactive', '--dry-run'],
                ['\n', '\n', '\n', '\n', 'y\n'], dir).then(function (res) {
                    assert.strictEqual(res.status, 0, res.stdout + res.stderr);
                    assert.ok(res.stdout.indexOf('dry-run') !== -1, res.stdout);
                    assert.ok(!fs.existsSync(path.join(dir, 'models.js')), 'must not write in dry-run');
                    assert.ok(!fs.existsSync(path.join(dir, 'database.js')), 'must not write in dry-run');
                });
        });

        it('generates a model from interactive answers', function () {
            var dir = makeProject({ 'package.json': MINIMAL_PKG });
            // Down-arrow + Enter selects "Create a model", then model name,
            // fields and the tests confirmation
            return runCliInteractive(['--interactive'],
                ['\x1B[B\n', 'MyTask\n', 'name:string, active:boolean\n', 'y\n'], dir).then(function (res) {
                    assert.strictEqual(res.status, 0, res.stdout + res.stderr);

                    var modelFile = path.join(dir, 'models', 'MytaskModel.js');
                    assert.ok(fs.existsSync(modelFile), 'model file missing - interactive answers did not drive generation');
                    assertValidJs(modelFile);
                    var content = fs.readFileSync(modelFile, 'utf8');
                    assert.ok(content.indexOf('name : { type : schema.String }') !== -1,
                        'interactive fields missing:\n' + content);
                    assert.ok(content.indexOf('active : { type : schema.Boolean }') !== -1,
                        'interactive fields missing:\n' + content);
                    assert.ok(fs.existsSync(path.join(dir, 'test', 'unit', 'mytask.js')),
                        'unit test missing for interactive run');
                });
        });
    });
});
