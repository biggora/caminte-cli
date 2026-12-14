/**
 * SQL Parser Test Suite
 * Tests parsing of MySQL, PostgreSQL, and SQLite dump files.
 */

var assert = require('assert');
var sqlparser = require('../lib/sqlparser');

describe('SQL Parser', function () {

  describe('checkdb()', function () {
    it('should detect MySQL dumps', function () {
      assert.strictEqual(sqlparser.checkdb('-- MySQL dump 10.13'), sqlparser.DB_MYSQL);
    });

    it('should detect phpMyAdmin dumps', function () {
      assert.strictEqual(sqlparser.checkdb('-- phpMyAdmin SQL Dump'), sqlparser.DB_MYSQL);
    });

    it('should detect MariaDB dumps', function () {
      assert.strictEqual(sqlparser.checkdb('-- MariaDB dump'), sqlparser.DB_MYSQL);
    });

    it('should detect PostgreSQL dumps', function () {
      assert.strictEqual(sqlparser.checkdb('-- PostgreSQL database dump'), sqlparser.DB_POSTGRES);
    });

    it('should detect pgSQL dumps', function () {
      assert.strictEqual(sqlparser.checkdb('-- pgSQL dump'), sqlparser.DB_POSTGRES);
    });

    it('should detect pg_dump output', function () {
      assert.strictEqual(sqlparser.checkdb('-- Dumped by pg_dump version 15'), sqlparser.DB_POSTGRES);
    });

    it('should detect SQLite dumps via AUTOINCREMENT', function () {
      assert.strictEqual(
        sqlparser.checkdb('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT)'),
        sqlparser.DB_SQLITE
      );
    });

    it('should detect SQLite via keyword', function () {
      assert.strictEqual(sqlparser.checkdb('-- sqlite database'), sqlparser.DB_SQLITE);
    });

    it('should return DB_UNKNOWN for unrecognized dumps', function () {
      assert.strictEqual(sqlparser.checkdb('some random data'), sqlparser.DB_UNKNOWN);
    });

    it('should return DB_UNKNOWN for empty string', function () {
      assert.strictEqual(sqlparser.checkdb(''), sqlparser.DB_UNKNOWN);
    });
  });

  describe('findTableName()', function () {
    it('should extract unquoted table name', function () {
      var sql = 'CREATE TABLE users (\nid INT\n)';
      assert.strictEqual(sqlparser.findTableName(sql), 'users');
    });

    it('should extract backtick-quoted table name', function () {
      var sql = 'CREATE TABLE `users` (\nid INT\n)';
      assert.strictEqual(sqlparser.findTableName(sql), 'users');
    });

    it('should extract double-quoted table name (PostgreSQL)', function () {
      var sql = 'CREATE TABLE "users" (\nid INT\n)';
      assert.strictEqual(sqlparser.findTableName(sql), 'users');
    });

    it('should handle IF NOT EXISTS', function () {
      var sql = 'CREATE TABLE IF NOT EXISTS users (\nid INT\n)';
      assert.strictEqual(sqlparser.findTableName(sql), 'users');
    });

    it('should handle schema-qualified names', function () {
      var sql = 'CREATE TABLE public.users (\nid INT\n)';
      assert.strictEqual(sqlparser.findTableName(sql), 'users');
    });

    it('should handle quoted schema-qualified names', function () {
      var sql = 'CREATE TABLE `mydb`.`users` (\nid INT\n)';
      assert.strictEqual(sqlparser.findTableName(sql), 'users');
    });

    it('should handle underscore in table name', function () {
      var sql = 'CREATE TABLE user_profiles (\nid INT\n)';
      assert.strictEqual(sqlparser.findTableName(sql), 'user_profiles');
    });
  });

  describe('findFields()', function () {
    it('should parse basic MySQL fields', function () {
      var lines = [
        '  `name` varchar(255) NOT NULL,',
        '  `email` varchar(100) DEFAULT NULL,',
        '  `age` int(11) DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields.length, 3);
      assert.strictEqual(result.fields[0].name, 'name');
      assert.strictEqual(result.fields[0].type, 'String');
      assert.strictEqual(result.fields[0].null, false);
      assert.strictEqual(result.fields[1].name, 'email');
      assert.strictEqual(result.fields[1].type, 'String');
      assert.strictEqual(result.fields[2].name, 'age');
      assert.strictEqual(result.fields[2].type, 'Number');
    });

    it('should skip id field', function () {
      var lines = [
        '  `id` int(11) NOT NULL AUTO_INCREMENT,',
        '  `name` varchar(255) NOT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields.length, 1);
      assert.strictEqual(result.fields[0].name, 'name');
    });

    it('should detect AUTO_INCREMENT', function () {
      var lines = [
        '  `seq` int(11) NOT NULL AUTO_INCREMENT'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].auto_increment, true);
    });

    it('should parse TEXT type', function () {
      var lines = ['  `content` text DEFAULT NULL'];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Text');
    });

    it('should parse BOOLEAN/TINYINT type', function () {
      var lines = ['  `active` tinyint(1) DEFAULT NULL'];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Boolean');
    });

    it('should parse FLOAT/REAL/DOUBLE type', function () {
      var lines = [
        '  `price` float DEFAULT NULL,',
        '  `weight` real DEFAULT NULL,',
        '  `amount` double DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Float');
      assert.strictEqual(result.fields[1].type, 'Float');
      assert.strictEqual(result.fields[2].type, 'Float');
    });

    it('should parse DATE/DATETIME/TIMESTAMP types', function () {
      var lines = [
        '  `created_at` datetime DEFAULT NULL,',
        '  `updated_at` timestamp DEFAULT NULL,',
        '  `birth_date` date DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Date');
      assert.strictEqual(result.fields[1].type, 'Date');
      assert.strictEqual(result.fields[2].type, 'Date');
    });

    it('should parse DECIMAL/NUMERIC types as Float', function () {
      var lines = [
        '  `price` decimal(10,2) DEFAULT NULL,',
        '  `rate` numeric(5,4) DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Float');
      assert.strictEqual(result.fields[1].type, 'Float');
    });

    it('should parse ENUM type as String', function () {
      var lines = [
        "  `status` enum('active','inactive','pending') NOT NULL"
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'String');
      assert.ok(Array.isArray(result.fields[0].enumValues));
      assert.deepStrictEqual(result.fields[0].enumValues, ['active', 'inactive', 'pending']);
    });

    it('should parse JSON/JSONB types', function () {
      var lines = [
        '  `metadata` json DEFAULT NULL,',
        '  `settings` jsonb DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_POSTGRES);
      assert.strictEqual(result.fields[0].type, 'JSON');
      assert.strictEqual(result.fields[1].type, 'JSON');
    });

    it('should parse UUID type as String with limit 36', function () {
      var lines = ['  user_uuid uuid DEFAULT NULL'];
      var result = sqlparser.findFields(lines, sqlparser.DB_POSTGRES);
      assert.strictEqual(result.fields[0].type, 'String');
      assert.strictEqual(result.fields[0].limit, 36);
    });

    it('should parse BYTEA/BLOB types as Blob (caminte has no Buffer type)', function () {
      var lines = [
        '  `image` blob DEFAULT NULL,',
        '  avatar bytea DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Blob');
      assert.strictEqual(result.fields[1].type, 'Blob');
    });

    it('should parse PostgreSQL ARRAY columns as JSON', function () {
      var lines = [
        '  tags text[] DEFAULT NULL',
        '  scores integer[] DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_POSTGRES);
      assert.strictEqual(result.fields[0].type, 'JSON');
      assert.strictEqual(result.fields[1].type, 'JSON');
    });

    it('should parse PostgreSQL SERIAL/BIGSERIAL as Number with auto_increment', function () {
      var lines = [
        '  seq serial NOT NULL',
        '  bigseq bigserial NOT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_POSTGRES);
      assert.strictEqual(result.fields[0].type, 'Number');
      assert.strictEqual(result.fields[0].auto_increment, true);
      assert.strictEqual(result.fields[1].type, 'Number');
      assert.strictEqual(result.fields[1].auto_increment, true);
    });

    it('should parse BIGINT/SMALLINT/MEDIUMINT as Number', function () {
      var lines = [
        '  `big_val` bigint DEFAULT NULL,',
        '  `small_val` smallint DEFAULT NULL,',
        '  `med_val` mediumint DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Number');
      assert.strictEqual(result.fields[1].type, 'Number');
      assert.strictEqual(result.fields[2].type, 'Number');
    });

    it('should parse MEDIUMTEXT/LONGTEXT as Text', function () {
      var lines = [
        '  `body` mediumtext DEFAULT NULL,',
        '  `full_text` longtext DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].type, 'Text');
      assert.strictEqual(result.fields[1].type, 'Text');
    });

    it('should extract PRIMARY KEY from inline definition', function () {
      var lines = [
        '  code varchar(10) PRIMARY KEY'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.ok(result.pkeys.indexOf('code') !== -1);
    });

    it('should extract PRIMARY KEY from separate line', function () {
      var lines = [
        '  `name` varchar(255) NOT NULL,',
        '  PRIMARY KEY (`name`)'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.ok(result.pkeys.indexOf('name') !== -1);
    });

    it('should extract KEY indexes', function () {
      var lines = [
        '  `name` varchar(255) NOT NULL,',
        '  KEY `idx_name` (`name`)'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.indexes.length, 1);
      assert.strictEqual(result.indexes[0].name, 'idx_name');
      assert.strictEqual(result.indexes[0].unique, 1);
    });

    it('should extract UNIQUE KEY indexes', function () {
      var lines = [
        '  `email` varchar(255) NOT NULL,',
        '  UNIQUE KEY `idx_email` (`email`)'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.indexes.length, 1);
      assert.strictEqual(result.indexes[0].name, 'idx_email');
      assert.strictEqual(result.indexes[0].unique, 2);
    });

    it('should parse DEFAULT values for strings', function () {
      var lines = ["  `status` varchar(20) DEFAULT 'active'"];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].default, 'active');
    });

    it('should handle fields with no DEFAULT', function () {
      var lines = ['  `name` varchar(255) NOT NULL'];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields[0].null, false);
    });

    it('should skip CONSTRAINT lines', function () {
      var lines = [
        '  `name` varchar(255) NOT NULL,',
        '  CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES users(id)'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields.length, 1);
    });

    it('should handle PostgreSQL double-quoted field names', function () {
      var lines = [
        '  "first_name" character varying(100) NOT NULL,',
        '  "last_name" character varying(100) DEFAULT NULL'
      ];
      var result = sqlparser.findFields(lines, sqlparser.DB_POSTGRES);
      assert.strictEqual(result.fields.length, 2);
      assert.strictEqual(result.fields[0].name, 'first_name');
      assert.strictEqual(result.fields[0].type, 'String');
    });

    it('should return empty arrays for empty input', function () {
      var result = sqlparser.findFields([], sqlparser.DB_MYSQL);
      assert.strictEqual(result.fields.length, 0);
      assert.strictEqual(result.indexes.length, 0);
      assert.strictEqual(result.pkeys.length, 0);
    });
  });

  describe('parse() - MySQL dump', function () {
    var mysqlDump = [
      '-- MySQL dump 10.13',
      '',
      'CREATE TABLE `users` (',
      '  `id` int(11) NOT NULL AUTO_INCREMENT,',
      '  `name` varchar(255) NOT NULL,',
      '  `email` varchar(255) DEFAULT NULL,',
      '  `age` int(11) DEFAULT NULL,',
      '  `active` tinyint(1) DEFAULT 1,',
      '  `metadata` json DEFAULT NULL,',
      '  `created_at` datetime DEFAULT NULL,',
      '  PRIMARY KEY (`id`),',
      '  KEY `idx_email` (`email`)',
      ')'
    ].join('\n');

    it('should parse MySQL dump into tables', function () {
      var tables = sqlparser.parse(mysqlDump, sqlparser.DB_MYSQL);
      assert.strictEqual(tables.length, 1);
      assert.strictEqual(tables[0].tableName, 'users');
      assert.strictEqual(tables[0].modelName, 'Users');
    });

    it('should extract fields from MySQL dump', function () {
      var tables = sqlparser.parse(mysqlDump, sqlparser.DB_MYSQL);
      var fields = tables[0].fields;
      // id is skipped
      assert.ok(fields.length >= 5);
      var nameField = fields.find(function (f) { return f.name === 'name'; });
      assert.ok(nameField);
      assert.strictEqual(nameField.type, 'String');
    });
  });

  describe('parse() - PostgreSQL dump', function () {
    var pgDump = [
      '-- PostgreSQL database dump',
      '',
      'CREATE TABLE users (',
      '  id serial NOT NULL,',
      '  name character varying(255) NOT NULL,',
      '  email character varying(255),',
      '  settings jsonb,',
      '  avatar_id uuid,',
      '  created_at timestamp without time zone',
      ')'
    ].join('\n');

    it('should parse PostgreSQL dump into tables', function () {
      var tables = sqlparser.parse(pgDump, sqlparser.DB_POSTGRES);
      assert.strictEqual(tables.length, 1);
      assert.strictEqual(tables[0].tableName, 'users');
    });
  });

  describe('parse() - multiple tables', function () {
    // Real SQL dumps terminate statements with semicolons and have ENGINE= clauses
    var multiDump = [
      '-- MySQL dump',
      '',
      'CREATE TABLE `users` (',
      '  `id` int(11) NOT NULL AUTO_INCREMENT,',
      '  `name` varchar(255) NOT NULL,',
      '  PRIMARY KEY (`id`)',
      ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;',
      '',
      'CREATE TABLE `posts` (',
      '  `id` int(11) NOT NULL AUTO_INCREMENT,',
      '  `title` varchar(255) NOT NULL,',
      '  `user_id` int(11) DEFAULT NULL,',
      '  PRIMARY KEY (`id`)',
      ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;'
    ].join('\n');

    it('should parse multiple tables', function () {
      var tables = sqlparser.parse(multiDump, sqlparser.DB_MYSQL);
      assert.strictEqual(tables.length, 2);
      assert.strictEqual(tables[0].tableName, 'users');
      assert.strictEqual(tables[1].tableName, 'posts');
    });
  });

  describe('findIndexes()', function () {
    it('should find CREATE INDEX statements', function () {
      var sql = 'CREATE INDEX idx_name ON users (name)';
      var indexes = sqlparser.findIndexes('users', sql, sqlparser.DB_MYSQL);
      assert.strictEqual(indexes.length, 1);
      assert.strictEqual(indexes[0].unique, 1);
    });

    it('should only match indexes for the correct table', function () {
      var sql = 'CREATE INDEX idx_name ON other_table (name)';
      var indexes = sqlparser.findIndexes('users', sql, sqlparser.DB_MYSQL);
      assert.strictEqual(indexes.length, 0);
    });

    it('should find PostgreSQL-style indexes with USING', function () {
      var sql = 'CREATE INDEX idx_name ON users USING btree (name)';
      var indexes = sqlparser.findIndexes('users', sql, sqlparser.DB_POSTGRES);
      assert.strictEqual(indexes.length, 1);
    });
  });

  describe('findUniqueIndexes()', function () {
    it('should find CREATE UNIQUE INDEX statements', function () {
      var sql = 'CREATE UNIQUE INDEX idx_email ON users (email)';
      var indexes = sqlparser.findUniqueIndexes('users', sql);
      assert.strictEqual(indexes.length, 1);
      assert.strictEqual(indexes[0].unique, 2);
    });

    it('should only match unique indexes for the correct table', function () {
      var sql = 'CREATE UNIQUE INDEX idx_email ON other_table (email)';
      var indexes = sqlparser.findUniqueIndexes('users', sql);
      assert.strictEqual(indexes.length, 0);
    });
  });

  describe('findPrimary()', function () {
    it('should find ALTER SEQUENCE ... OWNED BY primary key', function () {
      var sql = 'ALTER SEQUENCE users_id_seq OWNED BY users.user_id';
      var primary = sqlparser.findPrimary('users', sql);
      assert.strictEqual(primary, 'user_id');
    });

    it('should return undefined for no match', function () {
      var sql = 'SELECT 1';
      var primary = sqlparser.findPrimary('users', sql);
      assert.strictEqual(primary, undefined);
    });
  });

  describe('renderFields()', function () {
    it('should render fields as model properties', function (done) {
      var fields = [
        { name: 'name', type: 'String', limit: 255, null: false },
        { name: 'age', type: 'Number', limit: 11, null: true }
      ];
      sqlparser.renderFields(fields, function (rendered) {
        assert.strictEqual(rendered.length, 2);
        assert.ok(rendered[0].indexOf('name') !== -1);
        assert.ok(rendered[0].indexOf('schema.String') !== -1);
        assert.ok(rendered[0].indexOf('"null": false') !== -1);
        assert.ok(rendered[1].indexOf('age') !== -1);
        assert.ok(rendered[1].indexOf('schema.Number') !== -1);
        done();
      });
    });

    it('should handle empty fields array', function (done) {
      sqlparser.renderFields([], function (rendered) {
        assert.strictEqual(rendered.length, 0);
        done();
      });
    });

    it('should render JSON type correctly', function (done) {
      var fields = [{ name: 'data', type: 'JSON', null: true }];
      sqlparser.renderFields(fields, function (rendered) {
        assert.ok(rendered[0].indexOf('schema.JSON') !== -1);
        done();
      });
    });

    it('should render Buffer/Blob types as schema.Blob (a type caminte defines)', function (done) {
      var fields = [
        { name: 'image', type: 'Buffer', null: true },
        { name: 'doc', type: 'Blob', null: true }
      ];
      sqlparser.renderFields(fields, function (rendered) {
        assert.ok(rendered[0].indexOf('schema.Blob') !== -1, 'Buffer should map to schema.Blob: ' + rendered[0]);
        assert.ok(rendered[0].indexOf('schema.Buffer') === -1, 'schema.Buffer must not be emitted');
        assert.ok(rendered[1].indexOf('schema.Blob') !== -1);
        done();
      });
    });

    it('should render Float as Real', function (done) {
      var fields = [{ name: 'price', type: 'Float', null: true }];
      sqlparser.renderFields(fields, function (rendered) {
        assert.ok(rendered[0].indexOf('schema.Real') !== -1);
        done();
      });
    });

    it('should render index and unique flags', function (done) {
      var fields = [
        { name: 'email', type: 'String', null: true, index: 1 },
        { name: 'code', type: 'String', null: true, index: 2 }
      ];
      sqlparser.renderFields(fields, function (rendered) {
        assert.ok(rendered[0].indexOf('index : true') !== -1);
        assert.ok(rendered[1].indexOf('unique : true') !== -1);
        done();
      });
    });
  });

  describe('splitToStrings()', function () {
    it('should split SQL by newlines', function () {
      var sql = 'line1\nline2\nline3';
      var lines = sqlparser.splitToStrings(sql);
      assert.strictEqual(lines.length, 3);
    });
  });

  describe('utility functions', function () {
    it('cleanArray should remove falsy values', function () {
      var arr = [1, null, 2, undefined, 3, '', 0];
      var cleaned = sqlparser.cleanArray(arr);
      assert.deepStrictEqual(cleaned, [1, 2, 3]);
    });

    it('arrayUnique should remove duplicates', function () {
      var arr = [1, 2, 2, 3, 3, 3];
      var unique = sqlparser.arrayUnique(arr);
      assert.deepStrictEqual(unique, [1, 2, 3]);
    });
  });
});
