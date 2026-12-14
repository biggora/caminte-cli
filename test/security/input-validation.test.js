/**
 * Security Test Suite: Input Validation
 * Tests field name, model name, and path validation to prevent injection attacks.
 *
 * Phase 1.3: Input Validation - caminte-cli
 */

var assert = require('assert');
var validator = require('../../lib/validator');

describe('caminte-cli Input Validation', function () {

  describe('Field Name Validation', function () {
    it('should reject SQL reserved keywords as field names', function () {
      var reserved = [
        'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER',
        'TABLE', 'WHERE', 'FROM', 'JOIN', 'ORDER', 'GROUP', 'HAVING',
        'LIMIT', 'OFFSET', 'UNION', 'DISTINCT', 'AND', 'OR', 'NOT',
        'NULL', 'TRUE', 'FALSE', 'AS'
      ];

      reserved.forEach(function (keyword) {
        var result = validator.validateFieldName(keyword);
        assert.strictEqual(result.valid, false, 'Should reject: ' + keyword);
      });
    });

    it('should reject case-insensitive SQL keywords', function () {
      assert.strictEqual(validator.validateFieldName('select').valid, false);
      assert.strictEqual(validator.validateFieldName('Select').valid, false);
      assert.strictEqual(validator.validateFieldName('SELECT').valid, false);
    });

    it('should reject field names with SQL injection characters', function () {
      var invalidNames = [
        "id' OR '1'='1",
        'name; DROP TABLE users',
        'email--comment',
        'status/*comment*/',
        'age`backtick',
        'username\\escape'
      ];

      invalidNames.forEach(function (name) {
        var result = validator.validateFieldName(name);
        assert.strictEqual(result.valid, false, 'Should reject: ' + name);
      });
    });

    it('should accept valid field names', function () {
      var validNames = [
        'firstName',
        'email_address',
        'created_at',
        'is_active',
        'field1',
        '_private',
        'field123'
      ];

      validNames.forEach(function (name) {
        var result = validator.validateFieldName(name);
        assert.strictEqual(result.valid, true, 'Should accept: ' + name);
      });
    });

    it('should reject field names with special characters', function () {
      var invalidNames = [
        'field-name',
        'field.name',
        'field@name',
        'field#name',
        'field%name',
        'field&name',
        'field*name',
        'field(name)',
        'field[name]'
      ];

      invalidNames.forEach(function (name) {
        var result = validator.validateFieldName(name);
        assert.strictEqual(result.valid, false, 'Should reject: ' + name);
      });
    });

    it('should enforce field name length limits', function () {
      var tooLong = 'a'.repeat(65);
      var acceptable = 'a'.repeat(64);

      assert.strictEqual(validator.validateFieldName(tooLong).valid, false);
      assert.strictEqual(validator.validateFieldName(acceptable).valid, true);
    });

    it('should reject empty and null field names', function () {
      assert.strictEqual(validator.validateFieldName('').valid, false);
      assert.strictEqual(validator.validateFieldName(null).valid, false);
      assert.strictEqual(validator.validateFieldName(undefined).valid, false);
    });

    it('should reject EJS template injection', function () {
      assert.strictEqual(validator.validateFieldName('<%=evil%>').valid, false);
    });

    it('should reject template literal injection', function () {
      assert.strictEqual(validator.validateFieldName('${evil}').valid, false);
    });
  });

  describe('Model Name Validation', function () {
    it('should reject model names with dangerous patterns', function () {
      var dangerous = [
        '../etc/passwd',
        'Model; DROP TABLE users',
        "Model' OR '1'='1",
        'Model/*comment*/',
        'Model--comment',
        'Model`backtick'
      ];

      dangerous.forEach(function (name) {
        var result = validator.validateModelName(name);
        assert.strictEqual(result.valid, false, 'Should reject: ' + name);
      });
    });

    it('should accept valid model names', function () {
      var validNames = [
        'User',
        'UserProfile',
        'BlogPost',
        'Post',
        'user',
        'product'
      ];

      validNames.forEach(function (name) {
        var result = validator.validateModelName(name);
        assert.strictEqual(result.valid, true, 'Should accept: ' + name);
      });
    });

    it('should reject SQL reserved keywords as model names', function () {
      assert.strictEqual(validator.validateModelName('SELECT').valid, false);
      assert.strictEqual(validator.validateModelName('Table').valid, false);
      assert.strictEqual(validator.validateModelName('index').valid, false);
    });

    it('should enforce model name length limits', function () {
      var tooLong = 'A' + 'a'.repeat(64);
      assert.strictEqual(validator.validateModelName(tooLong).valid, false);
    });
  });

  describe('File Path Validation', function () {
    it('should prevent directory traversal', function () {
      var traversal = [
        '../models/user.js',
        '../../etc/passwd',
        'models/../../../sensitive'
      ];

      traversal.forEach(function (filePath) {
        var result = validator.validateFilePath(filePath);
        assert.strictEqual(result.valid, false, 'Should reject: ' + filePath);
      });
    });

    it('should reject absolute paths', function () {
      assert.strictEqual(validator.validateFilePath('/var/www/html').valid, false);
    });

    it('should accept valid relative paths', function () {
      var result = validator.validateFilePath('models');
      assert.strictEqual(result.valid, true);
    });

    it('should reject empty paths', function () {
      assert.strictEqual(validator.validateFilePath('').valid, false);
      assert.strictEqual(validator.validateFilePath(null).valid, false);
    });
  });

  describe('Application Name Validation', function () {
    it('should accept valid app names', function () {
      assert.strictEqual(validator.validateApplicationName('my-app').valid, true);
      assert.strictEqual(validator.validateApplicationName('myapp').valid, true);
      assert.strictEqual(validator.validateApplicationName('my_app').valid, true);
      assert.strictEqual(validator.validateApplicationName('app123').valid, true);
    });

    it('should reject dangerous app names', function () {
      assert.strictEqual(validator.validateApplicationName('../evil').valid, false);
      assert.strictEqual(validator.validateApplicationName('app;rm -rf').valid, false);
    });

    it('should enforce length limits', function () {
      var tooLong = 'a'.repeat(65);
      assert.strictEqual(validator.validateApplicationName(tooLong).valid, false);
    });
  });

  describe('Multiple Field Names Validation', function () {
    it('should validate an array of field names', function () {
      var result = validator.validateFieldNames(['name', 'email', 'age']);
      assert.strictEqual(result.valid, true);
      assert.strictEqual(result.sanitized.length, 3);
    });

    it('should report errors for invalid field names in array', function () {
      var result = validator.validateFieldNames(['name', 'SELECT', 'email']);
      assert.strictEqual(result.valid, false);
      assert.strictEqual(result.errors.length, 1);
      assert.strictEqual(result.sanitized.length, 2);
    });

    it('should reject non-array input', function () {
      var result = validator.validateFieldNames('not-an-array');
      assert.strictEqual(result.valid, false);
    });
  });

  describe('Template Sanitization', function () {
    it('should escape HTML entities', function () {
      var result = validator.sanitizeForTemplate('<script>alert("xss")</script>');
      assert.ok(result.indexOf('<') === -1);
      assert.ok(result.indexOf('>') === -1);
      assert.ok(result.indexOf('&lt;') !== -1);
    });

    it('should handle null and undefined', function () {
      assert.strictEqual(validator.sanitizeForTemplate(null), '');
      assert.strictEqual(validator.sanitizeForTemplate(undefined), '');
    });

    it('should convert non-strings to strings', function () {
      assert.strictEqual(validator.sanitizeForTemplate(123), '123');
      assert.strictEqual(validator.sanitizeForTemplate(true), 'true');
    });
  });

  describe('Whitelist Approach', function () {
    it('should only allow [a-zA-Z_$][a-zA-Z0-9_$]* for field names', function () {
      var whitelist = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/;

      var valid = ['field', '_field', 'field_name', 'field123', '$field'];
      var invalid = ['field-name', 'field name', 'field.name', 'field@name', '123field'];

      valid.forEach(function (name) {
        assert.ok(whitelist.test(name), 'Should match: ' + name);
      });

      invalid.forEach(function (name) {
        assert.ok(!whitelist.test(name), 'Should not match: ' + name);
      });
    });
  });
});
