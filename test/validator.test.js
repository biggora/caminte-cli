/**
 * Validator regression tests.
 *
 * Covers:
 * - stateless (non-global) dangerous-pattern regexes: repeated .test() calls
 *   must not be affected by a previous call (the old `g` flags made the
 *   module-level regexes stateful via lastIndex);
 * - the final path whitelist check in validateFilePath;
 * - sanitizeForTemplate behavior used to protect template interpolation.
 */

var assert = require('assert');
var validator = require('../lib/validator');

describe('Validator regressions', function () {

  describe('stateful regex (g flag) regression', function () {
    it('rejects a dangerous field name on repeated calls', function () {
      // The first call matches with /--/ - a stateful regex would leave
      // lastIndex > 0 and pass every subsequent call.
      var first = validator.validateFieldName('email--x');
      var second = validator.validateFieldName('email--x');
      assert.strictEqual(first.valid, false);
      assert.strictEqual(second.valid, false, 'second call must also be rejected (stateless regexes)');
    });

    it('does not let a previous dangerous call corrupt later valid calls', function () {
      var dangerous = validator.validateFieldName('a--b');
      var valid = validator.validateFieldName('email_address');
      assert.strictEqual(dangerous.valid, false);
      assert.strictEqual(valid.valid, true, 'valid name must stay valid after a rejected call');
    });

    it('rejects each dangerous pattern consistently across many calls', function () {
      var dangerousInputs = [
        'a--b', 'a/*b', 'a*/b', 'a;b', "a'b", 'a"b', 'a\\b', '${evil}',
        '<%evil%>', 'evil%>', 'a||b', 'a&&b', 'a`b'
      ];
      // run each input twice - stateful regexes would diverge on the second pass
      for (var pass = 0; pass < 2; pass++) {
        dangerousInputs.forEach(function (input) {
          var result = validator.validateFieldName(input);
          assert.strictEqual(result.valid, false,
            'pass ' + pass + ': must reject: ' + input);
        });
      }
    });

    it('rejects dangerous model names on repeated calls', function () {
      for (var pass = 0; pass < 2; pass++) {
        assert.strictEqual(validator.validateModelName('Model--x').valid, false);
        assert.strictEqual(validator.validateModelName('Model;drop').valid, false);
        assert.strictEqual(validator.validateModelName('User').valid, true);
      }
    });
  });

  describe('validateFilePath whitelist', function () {
    it('accepts paths made only of whitelisted characters', function () {
      ['models', 'models/user', './test', 'my project/test dir', 'a-b_c.d/e'].forEach(function (p) {
        var result = validator.validateFilePath(p);
        assert.strictEqual(result.valid, true, 'should accept: ' + p + ' (' + result.error + ')');
      });
    });

    it('accepts the default destination ./ on every platform', function () {
      // path.normalize('./') is an empty string on Linux and macOS; the
      // whitelist used to refuse it, so the CLI could not start there
      // without an explicit --destination-path
      ['./', './models/', './routes/'].forEach(function (p) {
        var result = validator.validateFilePath(p);
        assert.strictEqual(result.valid, true, 'should accept: ' + p + ' (' + result.error + ')');
      });
    });

    it('rejects paths with characters outside the whitelist', function () {
      ['models/x*y', 'test?x', 'a|b', 'models/<x>', 'path=with=equals'].forEach(function (p) {
        var result = validator.validateFilePath(p);
        assert.strictEqual(result.valid, false, 'should reject: ' + p);
      });
    });

    it('still rejects traversal and absolute paths before the whitelist', function () {
      assert.strictEqual(validator.validateFilePath('../etc/passwd').valid, false);
      assert.strictEqual(validator.validateFilePath('models/../../etc').valid, false);
      assert.strictEqual(validator.validateFilePath('C:\\Windows\\system32').valid, false);
    });
  });

  describe('sanitizeForTemplate', function () {
    it('leaves validated identifiers untouched', function () {
      assert.strictEqual(validator.sanitizeForTemplate('UserProfile'), 'UserProfile');
      assert.strictEqual(validator.sanitizeForTemplate('user'), 'user');
    });

    it('escapes quotes and angle brackets', function () {
      var out = validator.sanitizeForTemplate('a"b<c>d\'e/f');
      assert.ok(out.indexOf('"') === -1);
      assert.ok(out.indexOf('<') === -1);
      assert.ok(out.indexOf('>') === -1);
      assert.ok(out.indexOf("'") === -1);
    });
  });
});
