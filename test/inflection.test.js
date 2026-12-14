/**
 * Inflection Module Test Suite
 * Tests string transformation functions (pluralize, singularize, camelize, etc.)
 */

var assert = require('assert');
var inflection = require('../lib/inflection');

describe('Inflection Module', function () {

  describe('pluralize()', function () {
    it('should pluralize regular nouns', function () {
      assert.strictEqual(inflection.pluralize('user'), 'users');
      assert.strictEqual(inflection.pluralize('post'), 'posts');
      assert.strictEqual(inflection.pluralize('cat'), 'cats');
    });

    it('should handle irregular plurals', function () {
      assert.strictEqual(inflection.pluralize('person'), 'people');
      assert.strictEqual(inflection.pluralize('man'), 'men');
      assert.strictEqual(inflection.pluralize('child'), 'children');
      assert.strictEqual(inflection.pluralize('ox'), 'oxen');
    });

    it('should handle special endings', function () {
      assert.strictEqual(inflection.pluralize('bus'), 'buses');
      assert.strictEqual(inflection.pluralize('quiz'), 'quizzes');
      assert.strictEqual(inflection.pluralize('octopus'), 'octopi');
      assert.strictEqual(inflection.pluralize('status'), 'statuses');
    });

    it('should handle -y endings', function () {
      assert.strictEqual(inflection.pluralize('category'), 'categories');
      assert.strictEqual(inflection.pluralize('company'), 'companies');
    });

    it('should handle -x, -ch, -ss, -sh endings', function () {
      assert.strictEqual(inflection.pluralize('box'), 'boxes');
      assert.strictEqual(inflection.pluralize('match'), 'matches');
      assert.strictEqual(inflection.pluralize('class'), 'classes');
      assert.strictEqual(inflection.pluralize('dish'), 'dishes');
    });

    it('should not double-pluralize', function () {
      assert.strictEqual(inflection.pluralize('users'), 'users');
    });

    it('should handle uncountable words', function () {
      assert.strictEqual(inflection.pluralize('equipment'), 'equipment');
      assert.strictEqual(inflection.pluralize('information'), 'information');
      assert.strictEqual(inflection.pluralize('sheep'), 'sheep');
    });

    it('should accept override', function () {
      assert.strictEqual(inflection.pluralize('person', 'guys'), 'guys');
    });
  });

  describe('singularize()', function () {
    it('should singularize regular nouns', function () {
      assert.strictEqual(inflection.singularize('users'), 'user');
      assert.strictEqual(inflection.singularize('posts'), 'post');
    });

    it('should handle irregular singulars', function () {
      assert.strictEqual(inflection.singularize('people'), 'person');
      assert.strictEqual(inflection.singularize('men'), 'man');
      assert.strictEqual(inflection.singularize('children'), 'child');
    });

    it('should handle -ies endings', function () {
      assert.strictEqual(inflection.singularize('categories'), 'category');
      assert.strictEqual(inflection.singularize('companies'), 'company');
    });

    it('should handle -es endings', function () {
      assert.strictEqual(inflection.singularize('boxes'), 'box');
      assert.strictEqual(inflection.singularize('matches'), 'match');
      assert.strictEqual(inflection.singularize('buses'), 'bus');
    });

    it('should handle uncountable words', function () {
      assert.strictEqual(inflection.singularize('sheep'), 'sheep');
      assert.strictEqual(inflection.singularize('fish'), 'fish');
    });
  });

  describe('camelize()', function () {
    it('should camelize underscored words', function () {
      assert.strictEqual(inflection.camelize('message_properties'), 'MessageProperties');
    });

    it('should handle lowFirstLetter option', function () {
      assert.strictEqual(inflection.camelize('message_properties', true), 'messageProperties');
    });

    it('should handle single words', function () {
      assert.strictEqual(inflection.camelize('user'), 'User');
    });

    it('should handle slashes as namespace separators', function () {
      assert.strictEqual(inflection.camelize('admin/user'), 'Admin::User');
    });
  });

  describe('underscore()', function () {
    it('should underscore camelCase words', function () {
      assert.strictEqual(inflection.underscore('MessageProperties'), 'message_properties');
    });

    it('should handle single words', function () {
      assert.strictEqual(inflection.underscore('User'), 'user');
    });

    it('should handle :: as slash', function () {
      assert.strictEqual(inflection.underscore('Admin::User'), 'admin/user');
    });
  });

  describe('capitalize()', function () {
    it('should capitalize first letter and lowercase rest', function () {
      assert.strictEqual(inflection.capitalize('hello'), 'Hello');
      assert.strictEqual(inflection.capitalize('HELLO'), 'Hello');
      assert.strictEqual(inflection.capitalize('hello world'), 'Hello world');
    });
  });

  describe('humanize()', function () {
    it('should humanize underscored words', function () {
      assert.strictEqual(inflection.humanize('message_properties'), 'Message properties');
    });

    it('should remove _id suffix', function () {
      assert.strictEqual(inflection.humanize('user_id'), 'User');
    });

    it('should handle lowFirstLetter option', function () {
      assert.strictEqual(inflection.humanize('message_properties', true), 'message properties');
    });
  });

  describe('dasherize()', function () {
    it('should replace underscores and spaces with dashes', function () {
      assert.strictEqual(inflection.dasherize('message_properties'), 'message-properties');
      assert.strictEqual(inflection.dasherize('hello world'), 'hello-world');
    });
  });

  describe('titleize()', function () {
    it('should titleize words', function () {
      assert.strictEqual(inflection.titleize('message_properties'), 'Message Properties');
    });

    it('should not capitalize non-title words', function () {
      var result = inflection.titleize('message_properties_to_keep');
      assert.ok(result.indexOf('To') === -1 || result.indexOf('to') !== -1);
    });
  });

  describe('demodulize()', function () {
    it('should return last segment of :: separated string', function () {
      assert.strictEqual(inflection.demodulize('Message::Bus::Properties'), 'Properties');
    });

    it('should return the string if no :: present', function () {
      assert.strictEqual(inflection.demodulize('Properties'), 'Properties');
    });
  });

  describe('tableize()', function () {
    it('should tableize class names', function () {
      assert.strictEqual(inflection.tableize('MessageBusProperty'), 'message_bus_properties');
    });
  });

  describe('classify()', function () {
    it('should classify table names', function () {
      assert.strictEqual(inflection.classify('message_bus_properties'), 'MessageBusProperty');
    });
  });

  describe('foreignKey()', function () {
    it('should create foreign key from class name', function () {
      assert.strictEqual(inflection.foreignKey('MessageBusProperty'), 'message_bus_property_id');
    });

    it('should skip underbar before id when requested', function () {
      assert.strictEqual(inflection.foreignKey('MessageBusProperty', true), 'message_bus_propertyid');
    });
  });

  describe('ordinalize()', function () {
    it('should ordinalize numeric words', function () {
      assert.strictEqual(inflection.ordinalize('the 1 pitch'), 'the 1st pitch');
      assert.strictEqual(inflection.ordinalize('1'), '1st');
      assert.strictEqual(inflection.ordinalize('2'), '2nd');
      assert.strictEqual(inflection.ordinalize('3'), '3rd');
      assert.strictEqual(inflection.ordinalize('22'), '22nd');
      assert.strictEqual(inflection.ordinalize('113'), '113th');
      assert.strictEqual(inflection.ordinalize('11 12 13'), '11th 12th 13th');
      assert.strictEqual(inflection.ordinalize('21 22 23'), '21st 22nd 23rd');
    });

    it('should leave non-numeric words untouched', function () {
      assert.strictEqual(inflection.ordinalize('hello world'), 'hello world');
    });
  });

  describe('String.prototype pollution (opt-in only)', function () {
    // caminte-cli must not mutate String.prototype on require()
    it('should NOT pollute String.prototype by default', function () {
      assert.strictEqual(typeof String.prototype.pluralize, 'undefined');
      assert.strictEqual(typeof String.prototype.singularize, 'undefined');
      assert.strictEqual(typeof String.prototype.camelize, 'undefined');
      assert.strictEqual(typeof String.prototype.capitalize, 'undefined');
      assert.strictEqual(typeof String.prototype.foreign_key, 'undefined');
      assert.strictEqual(typeof String.prototype._plural_rules, 'undefined');
      assert.strictEqual(typeof String.prototype._uncountable_words, 'undefined');
    });

    it('should restore prototype methods with enableStringPrototype() and warn exactly once', function () {
      var warnings = [];
      var origWarn = console.warn;
      console.warn = function (msg) {
        warnings.push(String(msg));
      };
      try {
        inflection.enableStringPrototype();
        inflection.enableStringPrototype(); // second call must not warn again
      } finally {
        console.warn = origWarn;
      }

      assert.strictEqual(warnings.length, 1, 'expected exactly one deprecation warning, got: ' + warnings.length);
      assert.ok(warnings[0].indexOf('deprecated') !== -1);

      assert.strictEqual(typeof String.prototype.pluralize, 'function');
      assert.strictEqual('user'.pluralize(), 'users');
      assert.strictEqual('users'.singularize(), 'user');
      assert.strictEqual('user_name'.camelize(), 'UserName');
      assert.strictEqual('hello'.capitalize(), 'Hello');
      assert.strictEqual('MessageBusProperty'.tableize(), 'message_bus_properties');
      assert.strictEqual('the 1 pitch'.ordinalize(), 'the 1st pitch');
      assert.ok(Array.isArray(String.prototype._plural_rules));
    });
  });
});
