/*
 Copyright (c) 2010 Ryan Schuft (ryan.schuft@gmail.com)

 Permission is hereby granted, free of charge, to any person obtaining a copy
 of this software and associated documentation files (the "Software"), to deal
 in the Software without restriction, including without limitation the rights
 to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the Software is
 furnished to do so, subject to the following conditions:

 The above copyright notice and this permission notice shall be included in
 all copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 THE SOFTWARE.
 */

/*
 This code is based in part on the work done in Ruby to support
 infection as part of Ruby on Rails in the ActiveSupport's Inflector
 and Inflections classes.  It was initally ported to Javascript by
 Ryan Schuft (ryan.schuft@gmail.com) in 2007.

 The code is available at http://code.google.com/p/inflection-js/

 The standalone functions:
 1. Require this module: var inflection = require('./inflection');
 2. Call the exported functions directly:

 inflection.pluralize('person') == 'people'
 inflection.singularize('people') == 'person'
 inflection.camelize('message_properties') == 'MessageProperties'
 inflection.underscore('MessageProperties') == 'message_properties'
 inflection.humanize('message_properties') == 'Message properties'
 inflection.capitalize('message_properties') == 'Message_properties'
 inflection.dasherize('message_properties') == 'message-properties'
 inflection.titleize('message_properties') == 'Message Properties'
 inflection.demodulize('Message::Bus::Properties') == 'Properties'
 inflection.tableize('MessageBusProperty') == 'message_bus_properties'
 inflection.classify('message_bus_properties') == 'MessageBusProperty'
 inflection.foreignKey('MessageBusProperty') == 'message_bus_property_id'
 inflection.ordinalize('the 1 pitch') == 'the 1st pitch'

 String.prototype pollution is opt-in only: call
 inflection.enableStringPrototype() to restore the legacy behavior.
 */

/*
 This sets up some constants for later use
 */
var InflectionJS;

InflectionJS = {
    /*
     This is a list of nouns that use the same form for both singular and plural.
     This list should remain entirely in lower case to correctly match Strings.
     */
    uncountable_words: [
        'equipment', 'information', 'rice', 'money', 'species', 'series',
        'fish', 'sheep', 'moose', 'deer', 'news'
    ],

    /*
     These rules translate from the singular form of a noun to its plural form.
     */
    plural_rules: [
        [new RegExp('(m)an$', 'gi'), '$1en'],
        [new RegExp('(pe)rson$', 'gi'), '$1ople'],
        [new RegExp('(child)$', 'gi'), '$1ren'],
        [new RegExp('^(ox)$', 'gi'), '$1en'],
        [new RegExp('(ax|test)is$', 'gi'), '$1es'],
        [new RegExp('(octop|vir)us$', 'gi'), '$1i'],
        [new RegExp('(alias|status)$', 'gi'), '$1es'],
        [new RegExp('(bu)s$', 'gi'), '$1ses'],
        [new RegExp('(buffal|tomat|potat)o$', 'gi'), '$1oes'],
        [new RegExp('([ti])um$', 'gi'), '$1a'],
        [new RegExp('sis$', 'gi'), 'ses'],
        [new RegExp('(?:([^f])fe|([lr])f)$', 'gi'), '$1$2ves'],
        [new RegExp('(hive)$', 'gi'), '$1s'],
        [new RegExp('([^aeiouy]|qu)y$', 'gi'), '$1ies'],
        [new RegExp('(x|ch|ss|sh)$', 'gi'), '$1es'],
        [new RegExp('(matr|vert|ind)ix|ex$', 'gi'), '$1ices'],
        [new RegExp('([m|l])ouse$', 'gi'), '$1ice'],
        [new RegExp('(quiz)$', 'gi'), '$1zes'],
        [new RegExp('s$', 'gi'), 's'],
        [new RegExp('$', 'gi'), 's']
    ],

    /*
     These rules translate from the plural form of a noun to its singular form.
     */
    singular_rules: [
        [new RegExp('(m)en$', 'gi'), '$1an'],
        [new RegExp('(pe)ople$', 'gi'), '$1rson'],
        [new RegExp('(child)ren$', 'gi'), '$1'],
        [new RegExp('([ti])a$', 'gi'), '$1um'],
        [new RegExp('((a)naly|(b)a|(d)iagno|(p)arenthe|(p)rogno|(s)ynop|(t)he)ses$', 'gi'), '$1$2sis'],
        [new RegExp('(hive)s$', 'gi'), '$1'],
        [new RegExp('(tive)s$', 'gi'), '$1'],
        [new RegExp('(curve)s$', 'gi'), '$1'],
        [new RegExp('([lr])ves$', 'gi'), '$1f'],
        [new RegExp('([^fo])ves$', 'gi'), '$1fe'],
        [new RegExp('([^aeiouy]|qu)ies$', 'gi'), '$1y'],
        [new RegExp('(s)eries$', 'gi'), '$1eries'],
        [new RegExp('(m)ovies$', 'gi'), '$1ovie'],
        [new RegExp('(x|ch|ss|sh)es$', 'gi'), '$1'],
        [new RegExp('([m|l])ice$', 'gi'), '$1ouse'],
        [new RegExp('(bus)es$', 'gi'), '$1'],
        [new RegExp('(o)es$', 'gi'), '$1'],
        [new RegExp('(shoe)s$', 'gi'), '$1'],
        [new RegExp('(cris|ax|test)es$', 'gi'), '$1is'],
        [new RegExp('(octop|vir)i$', 'gi'), '$1us'],
        [new RegExp('(alias|status)es$', 'gi'), '$1'],
        [new RegExp('^(ox)en', 'gi'), '$1'],
        [new RegExp('(vert|ind)ices$', 'gi'), '$1ex'],
        [new RegExp('(matr)ices$', 'gi'), '$1ix'],
        [new RegExp('(quiz)zes$', 'gi'), '$1'],
        [new RegExp('s$', 'gi'), '']
    ],

    /*
     This is a list of words that should not be capitalized for title case
     */
    non_titlecased_words: [
        'and', 'or', 'nor', 'a', 'an', 'the', 'so', 'but', 'to', 'of', 'at',
        'by', 'from', 'into', 'on', 'onto', 'off', 'out', 'in', 'over',
        'with', 'for'
    ],

    /*
     These are regular expressions used for converting between String formats
     */
    id_suffix: new RegExp('(_ids|_id)$', 'g'),
    underbar: new RegExp('_', 'g'),
    space_or_underbar: new RegExp('[ _]', 'g'),
    uppercase: new RegExp('([A-Z])', 'g'),
    underbar_prefix: new RegExp('^_'),

    /*
     This is a helper method that applies rules based replacement to a String
     Signature:
     InflectionJS.apply_rules(str, rules, skip, override) == String
     Arguments:
     str - String - String to modify and return based on the passed rules
     rules - Array: [RegExp, String] - Regexp to match paired with String to use for replacement
     skip - Array: [String] - Strings to skip if they match
     override - String (optional) - String to return as though this method succeeded (used to conform to APIs)
     Returns:
     String - passed String modified by passed rules
     Examples:
     InflectionJS.apply_rules("cows", InflectionJs.singular_rules) === 'cow'
     */
    apply_rules: function (str, rules, skip, override) {
        if (override) {
            str = override;
        }
        else {
            var ignore = (skip.indexOf(str.toLowerCase()) > -1);
            if (!ignore) {
                for (var x = 0; x < rules.length; x++) {
                    if (str.match(rules[x][0])) {
                        str = str.replace(rules[x][0], rules[x][1]);
                        break;
                    }
                }
            }
        }
        return str;
    }
};

// NOTE: String.prototype / Array.prototype are NOT modified at load time.
// See enableStringPrototype() below for the explicit opt-in.

/*
 Standalone implementations (canonical). These do not depend on `this`,
 so they survive destructured imports.
 */

function pluralize(str, plural) {
    return InflectionJS.apply_rules(
        String(str),
        InflectionJS.plural_rules,
        InflectionJS.uncountable_words,
        plural
    );
}

function singularize(str, singular) {
    return InflectionJS.apply_rules(
        String(str),
        InflectionJS.singular_rules,
        InflectionJS.uncountable_words,
        singular
    );
}

function camelize(str, lowFirstLetter) {
    var lower = String(str).toLowerCase();
    var str_path = lower.split('/');
    for (var i = 0; i < str_path.length; i++) {
        var str_arr = str_path[i].split('_');
        var initX = ((lowFirstLetter && i + 1 === str_path.length) ? (1) : (0));
        for (var x = initX; x < str_arr.length; x++) {
            str_arr[x] = str_arr[x].charAt(0).toUpperCase() + str_arr[x].substring(1);
        }
        str_path[i] = str_arr.join('');
    }
    return str_path.join('::');
}

function underscore(str) {
    var str_path = String(str).split('::');
    for (var i = 0; i < str_path.length; i++) {
        str_path[i] = str_path[i].replace(InflectionJS.uppercase, '_$1');
        str_path[i] = str_path[i].replace(InflectionJS.underbar_prefix, '');
    }
    return str_path.join('/').toLowerCase();
}

function humanize(str, lowFirstLetter) {
    var lower = String(str).toLowerCase();
    lower = lower.replace(InflectionJS.id_suffix, '');
    lower = lower.replace(InflectionJS.underbar, ' ');
    if (!lowFirstLetter) {
        lower = capitalize(lower);
    }
    return lower;
}

function capitalize(str) {
    var lower = String(str).toLowerCase();
    return lower.substring(0, 1).toUpperCase() + lower.substring(1);
}

function dasherize(str) {
    return String(str).replace(InflectionJS.space_or_underbar, '-');
}

function titleize(str) {
    var lower = String(str).toLowerCase();
    lower = lower.replace(InflectionJS.underbar, ' ');
    var str_arr = lower.split(' ');
    for (var x = 0; x < str_arr.length; x++) {
        var d = str_arr[x].split('-');
        for (var i = 0; i < d.length; i++) {
            if (InflectionJS.non_titlecased_words.indexOf(d[i].toLowerCase()) < 0) {
                d[i] = capitalize(d[i]);
            }
        }
        str_arr[x] = d.join('-');
    }
    lower = str_arr.join(' ');
    return lower.substring(0, 1).toUpperCase() + lower.substring(1);
}

function demodulize(str) {
    var str_arr = String(str).split('::');
    return str_arr[str_arr.length - 1];
}

function tableize(str) {
    return pluralize(underscore(str));
}

function classify(str) {
    return singularize(camelize(str));
}

function foreignKey(str, dropIdUbar) {
    var demod = demodulize(str);
    var underscored = underscore(demod);
    return underscored + ((dropIdUbar) ? ('') : ('_')) + 'id';
}

function ordinalize(str) {
    var str_arr = String(str).split(' ');
    for (var x = 0; x < str_arr.length; x++) {
        var i = parseInt(str_arr[x], 10);
        if (!isNaN(i)) {
            var ltd = str_arr[x].substring(str_arr[x].length - 2);
            var ld = str_arr[x].substring(str_arr[x].length - 1);
            var suf = 'th';
            if (ltd !== '11' && ltd !== '12' && ltd !== '13') {
                if (ld === '1') {
                    suf = 'st';
                }
                else if (ld === '2') {
                    suf = 'nd';
                }
                else if (ld === '3') {
                    suf = 'rd';
                }
            }
            str_arr[x] += suf;
        }
    }
    return str_arr.join(' ');
}

/*
 Legacy String.prototype surface, opt-in only.
 */
var PROTOTYPE_METHODS = [
    ['pluralize', function (plural) { return pluralize(this, plural); }],
    ['singularize', function (singular) { return singularize(this, singular); }],
    ['camelize', function (lowFirstLetter) { return camelize(this, lowFirstLetter); }],
    ['underscore', function () { return underscore(this); }],
    ['humanize', function (lowFirstLetter) { return humanize(this, lowFirstLetter); }],
    ['capitalize', function () { return capitalize(this); }],
    ['dasherize', function () { return dasherize(this); }],
    ['titleize', function () { return titleize(this); }],
    ['demodulize', function () { return demodulize(this); }],
    ['tableize', function () { return tableize(this); }],
    ['classify', function () { return classify(this); }],
    ['foreign_key', function (dropIdUbar) { return foreignKey(this, dropIdUbar); }],
    ['ordinalize', function () { return ordinalize(this); }]
];

var PROTOTYPE_DATA = [
    ['_uncountable_words', 'uncountable_words'],
    ['_plural_rules', 'plural_rules'],
    ['_singular_rules', 'singular_rules'],
    ['_non_titlecased_words', 'non_titlecased_words']
];

var prototypeWarningEmitted = false;

/**
 * Opt-in: (re)installs the legacy String.prototype methods and data
 * properties. Emits a one-time deprecation warning on the first call.
 * @returns {void}
 */
function enableStringPrototype() {
    if (!prototypeWarningEmitted) {
        console.warn('[caminte-cli] DEPRECATION: String.prototype inflection methods are deprecated. '
            + 'Use the standalone functions exported by caminte-cli/lib/inflection '
            + '(pluralize, camelize, underscore, ...). This opt-in will be removed in a future major release.');
        prototypeWarningEmitted = true;
    }
    PROTOTYPE_DATA.forEach(function (entry) {
        if (!String.prototype[entry[0]]) {
            String.prototype[entry[0]] = InflectionJS[entry[1]];
        }
    });
    PROTOTYPE_METHODS.forEach(function (entry) {
        if (!String.prototype[entry[0]]) {
            String.prototype[entry[0]] = entry[1];
        }
    });
}

module.exports = {
  // Legacy internals export (kept for backward compatibility)
  ...InflectionJS,

  // Standalone functions (recommended)
  pluralize: pluralize,
  singularize: singularize,
  camelize: camelize,
  underscore: underscore,
  humanize: humanize,
  capitalize: capitalize,
  dasherize: dasherize,
  titleize: titleize,
  demodulize: demodulize,
  tableize: tableize,
  classify: classify,
  foreignKey: foreignKey,
  ordinalize: ordinalize,

  // Explicit opt-in for the legacy String.prototype pollution
  enableStringPrototype: enableStringPrototype,

  // Legacy snake_case alias kept for convenience
  foreign_key: foreignKey
};
