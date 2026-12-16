'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const documentation = [
    'README.md',
    'LICENSE',
    'CHANGELOG.md',
    'CONTRIBUTING.md'
];

const root = path.resolve(__dirname, '..');
const pkg = require('../package.json');
const temporaryBase = fs.realpathSync(os.tmpdir());
const temporary = fs.mkdtempSync(path.join(temporaryBase, pkg.name + '-package-'));
const consumer = path.join(temporary, 'consumer');
const env = { ...process.env, NODE_PATH: '', NODE_OPTIONS: '' };
delete env.CAMINTE_CORE;

const npmCli = process.env.npm_execpath || [
    path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
    path.resolve(path.dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js')
].find(candidate => fs.existsSync(candidate));
assert.ok(npmCli, 'Cannot locate npm; run with npm exec -- node scripts/check-package.js');

const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path') || 'PATH';
env[pathKey] = [path.dirname(process.execPath), path.dirname(npmCli), env[pathKey]].join(path.delimiter);

function node(args, cwd = consumer) {
    return execFileSync(process.execPath, args, {
        cwd, env, encoding: 'utf8', timeout: 300000, maxBuffer: 8 * 1024 * 1024
    });
}

function npm(args, cwd = consumer) {
    return node([npmCli, ...args], cwd);
}

function install(dependencies, cwd = consumer) {
    npm(['install', '--omit=dev', '--ignore-scripts=false', '--no-audit', '--no-fund',
        '--package-lock=false', ...dependencies], cwd);
}

function checkDocumentation(installed) {
    for (const filename of documentation) {
        assert.ok(fs.statSync(path.join(installed, filename)).isFile(), 'Missing ' + filename);
        const markdown = fs.readFileSync(path.join(installed, filename), 'utf8')
            .replace(/^```[^\n]*\n[\s\S]*?^```/gm, '');
        for (const match of markdown.matchAll(/\]\(([^)\s]+)\)/g)) {
            if (/^(?:[a-z]+:|#)/i.test(match[1])) {
                continue;
            }
            const target = decodeURIComponent(match[1].split('#')[0]);
            assert.ok(fs.existsSync(path.resolve(installed, path.dirname(filename), target)),
                filename + ' links to missing ' + match[1]);
        }
    }
}

async function check() {
    console.log('Checking ' + pkg.name + '@' + pkg.version + ' on ' + process.version);
    const [archive] = JSON.parse(npm(['pack', '--json', '--ignore-scripts',
        '--pack-destination', temporary], root));
    const contents = archive.files.map(file => file.path);
    for (const filename of documentation) {
        assert.ok(contents.includes(filename), 'Archive is missing ' + filename);
    }
    assert.ok(!contents.some(filename =>
        /^(?:test\/|scripts\/|docs\/maintenance\/|\.github\/|\.claude\/|\.serena\/|node_modules\/|AGENTS\.md$|CLAUDE\.md$)/.test(filename)),
    'Archive contains development-only files');
    fs.mkdirSync(consumer);
    fs.writeFileSync(path.join(consumer, 'package.json'),
        JSON.stringify({ name: 'package-consumer', private: true, version: '0.0.0' }));
    install([path.join(temporary, archive.filename)]);
    const installed = path.join(consumer, 'node_modules', pkg.name);
    assert.ok(!fs.lstatSync(installed).isSymbolicLink(), 'Expected an archive install, not a link');
    assert.equal(JSON.parse(fs.readFileSync(path.join(installed, 'package.json'))).version, pkg.version);
    checkDocumentation(installed);
    const executable = path.join(installed, 'bin', 'caminte');
    assert.ok(fs.existsSync(path.join(consumer, 'node_modules/.bin',
        process.platform === 'win32' ? 'caminte.cmd' : 'caminte')));
    assert.match(npm(['exec', '--no', '--', 'caminte', '--help']), /--model/);
    assert.match(node([executable, '--help']), /postgresql/);
    assert.equal(require(path.join(installed, 'lib/adapters')).adapterPackage('ARANGODB').npm, 'arangojs');
    const registry = require(path.join(installed, 'lib/adapter-registry.json'));
    assert.equal(registry.http.capabilities.runtime, 'browser');
    assert.equal(registry.cassandra.capabilities.automigrate, 'drop-and-recreate-tables');
    const project = path.join(consumer, 'project');
    fs.mkdirSync(project);
    fs.writeFileSync(path.join(project, 'package.json'),
        JSON.stringify({ name: 'cli-consumer', private: true, version: '0.0.0' }));
    const original = fs.readFileSync(path.join(project, 'package.json'), 'utf8');
    node([executable, '--init', '--adapter', 'SQLITE', '--dry-run', '--force'], project);
    assert.equal(fs.readFileSync(path.join(project, 'package.json'), 'utf8'), original);
    assert.deepEqual(fs.readdirSync(project), ['package.json']);
    // This disposable project already contains package.json; accept only its initialization.
    node([executable, '--init', '--adapter', 'SQLITE', '--force'], project);
    assert.equal(JSON.parse(fs.readFileSync(path.join(project, 'package.json'))).caminte.adapter, 'sqlite3');
    assert.equal(JSON.parse(fs.readFileSync(path.join(project, 'package.json'))).scripts.test, 'mocha -r should -R spec');
    assert.equal(require(path.join(project, 'database.js')).development.driver, 'sqlite3');
    for (const dependency of ['caminte', 'sqlite3', 'underscore']) {
        assert.ok(!fs.lstatSync(path.join(project, 'node_modules', dependency)).isSymbolicLink(),
            'Initialization must install the application dependency: ' + dependency);
    }
    node([executable, '--model', 'User', 'name', 'email', 'active:bool'], project);
    node([executable, '--route', 'User'], project);
    install(['express@^5.0.1'], project);
    assert.ok(fs.existsSync(path.join(project, 'models.js')));
    assert.ok(fs.existsSync(path.join(project, 'database.js')));
    assert.ok(fs.existsSync(path.join(project, 'routes/users.js')));
    node(['--check', 'models/UserModel.js'], project);
    const readme = fs.readFileSync(path.join(installed, 'README.md'), 'utf8');
    const lifecycle = readme.match(/### Generated initialization and shutdown\r?\n[\s\S]*?```javascript\r?\n([\s\S]*?)```/);
    assert.ok(lifecycle, 'Installed README must contain the complete lifecycle example');
    fs.writeFileSync(path.join(project, 'lifecycle.cjs'), lifecycle[1]);
    const execution = spawnSync(process.execPath, ['lifecycle.cjs'], {
        cwd: project, env, encoding: 'utf8', timeout: 30000
    });
    assert.equal(execution.status, 0, execution.stdout + execution.stderr);
    assert.equal(execution.stderr, '', 'Generated lifecycle must not hide database errors');
    assert.match(execution.stdout, /Generated lifecycle passed\./);
    assert.ok(fs.statSync(path.join(project, 'db/test.db')).size > 0);
    console.log('Generated project uses caminte@' +
        JSON.parse(fs.readFileSync(path.join(project, 'node_modules/caminte/package.json'))).version);
}

check().then(() => {
    // Only remove the newly created directory directly inside the resolved temp directory.
    assert.equal(path.dirname(fs.realpathSync(temporary)), temporaryBase);
    assert.ok(path.basename(temporary).startsWith(pkg.name + '-package-'));
    fs.rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    console.log('Archive installation, documentation and consumer checks passed.');
}).catch(error => {
    console.error(error);
    console.error('Failed consumer project retained at ' + temporary);
    process.exitCode = 1;
});
