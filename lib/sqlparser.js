/**
 * SQL Dump Parser for CaminteJS CLI
 * Parses MySQL, PostgreSQL, and SQLite dump files into model definitions.
 *
 * Created by Alex on 12/15/2015.
 * Updated: 2026 - Added support for modern SQL types (ENUM, JSON/JSONB,
 * DECIMAL/NUMERIC, SERIAL/BIGSERIAL, UUID, BYTEA, ARRAY).
 */
var inflection = require('./inflection');

// Database type constants
var DB_UNKNOWN = 0;
var DB_MYSQL = 1;
var DB_SQLITE = 2;
var DB_POSTGRES = 3;

module.exports = {
    // Expose constants for testing
    DB_UNKNOWN: DB_UNKNOWN,
    DB_MYSQL: DB_MYSQL,
    DB_SQLITE: DB_SQLITE,
    DB_POSTGRES: DB_POSTGRES,

    checkdb : function (data) {
        'use strict';
        var type;
        switch (true) {
            case /PostgreSQL/gim.test(data):
            case /pgSQL/gim.test(data):
            case /pg_dump/gim.test(data):
                type = DB_POSTGRES;
                break;
            case /phpMyAdmin/gim.test(data):
            case /MySQL/gim.test(data):
            case /MariaDB/gim.test(data):
                type = DB_MYSQL;
                break;
            case /PRIMARY\sKEY\sAUTOINCREMENT/gim.test(data):
            case /AUTOINCREMENT/gim.test(data):
            case /sqlite/gim.test(data):
                type = DB_SQLITE;
                break;
            default:
                type = DB_UNKNOWN;
        }
        return type;
    },
    parse: function (sql, type) {
        'use strict';
        var self = this, tables = [], result;
        type = parseInt(type);
        var regex = /^(CREATE\sTABLE\sIF\sNOT\sEXISTS|CREATE\sTABLE\s)([\s`a-zA-Z0-9.,()_'"\-:=[\]{}]+)$/gim;
        if (type === DB_POSTGRES) {
            regex = /^(CREATE\sTABLE\sIF\sNOT\sEXISTS|CREATE\sTABLE\s)([\sa-zA-Z0-9,():'"_[\]]+$)/gim;
        }

        while ((result = regex.exec(sql)) !== null) {
            var tsql = result[0], cindexes = [], uindexes = [];
            var tname = self.findTableName(tsql);
            if (tname) {
                var primary, table = {
                    modelName: inflection.camelize(tname).replace(/_/g, ''),
                    tableName: tname,
                    version: '0.0.1',
                    created: new Date().toISOString(),
                    fields: [],
                    indexes: [],
                    pkeys: []
                };
                if (type === DB_POSTGRES) {
                    primary = self.findPrimary(table.tableName, sql);
                }
                var ssqls = self.splitToStrings(tsql);
                ssqls.shift();

                if (type === DB_POSTGRES || type === DB_SQLITE || type === DB_MYSQL) {
                    cindexes = self.findIndexes(table.tableName, sql, type);
                    uindexes = self.findUniqueIndexes(table.tableName, sql);
                }

                var fdata = self.findFields(ssqls, type);
                var indexes = fdata.indexes.concat(cindexes);
                indexes = indexes.concat(uindexes);
                indexes = self.arrayUnique(indexes);
                indexes = self.cleanArray(indexes);
                if (primary) {
                    fdata.pkeys.push(primary)
                }

                for (var fi = 0; fi < fdata.fields.length; fi++) {
                    for (var ii = 0; ii < indexes.length; ii++) {
                        if (!indexes[ii] || !indexes[ii].name) {continue;}
                        if (indexes[ii].name === fdata.fields[fi].name.replace(/"/g, '')) {
                            fdata.fields[fi].index = indexes[ii].unique;
                            delete indexes[ii];
                        }
                    }
                }

                indexes = self.cleanArray(indexes);
                table.fields = fdata.fields;
                table.indexes = indexes;
                table.pkeys = fdata.pkeys;
                tables.push(table);
            }
        }
        return tables;
    },
    renderFields : function (fields, cb) {
        'use strict';
        var sfields = [], count = fields.length;
        if (count < 1) {
            return cb(sfields);
        }

        fields.forEach(function (field) {
            // Map parser types to schema types
            // `Buffer` is not a caminte schema type: BLOB/BYTEA columns are
            // represented with caminte's `Blob` type (see lib/schema.js).
            var schemaType = field.type;
            switch (field.type) {
                case 'JSON':
                    schemaType = 'JSON';
                    break;
                case 'Buffer':
                case 'Blob':
                case 'Bytes':
                    schemaType = 'Blob';
                    break;
                case 'Float':
                    schemaType = 'Real';
                    break;
            }
            var row = '         ' + field.name + ': { type: schema.' + schemaType;
            if (field.limit) {
                row += ', limit: ' + field.limit + '';
            }
            if (field.null === false) {
                row += ', "null": false';
                row += ', "allowNull": false';
            } else {
                row += ', "null": true';
                row += ', "allowNull": true';
            }
            if (field.default) {
                switch (field.type) {
                    case 'Number':
                    case 'Integer':
                    case 'Real':
                    case 'Float':
                    case 'Boolean':
                        break;
                    default:
                        field.default = '"' + field.default + '"';
                }
                row += ', default: ' + field.default + '';
            }

            if (parseInt(field.index) > 0) {
                row += ', ' + (parseInt(field.index, 10) === 1 ? 'index' : 'unique') + ' : true';
            }
            row += ' }';
            sfields.push(row);
            if (--count === 0) {
                cb(sfields)
            }
        });
    },
    splitToStrings: function (tsql) {
        'use strict';
        return tsql.split(/\n/);
    },
    findTableName: function (tsql, type) {
        'use strict';
        var tName;
        tsql = tsql.replace(/^\s+|\s+$/, '');
        // Match: CREATE TABLE [IF NOT EXISTS] [`"schema".]`"tablename"` (
        // Handles backtick-quoted, double-quoted, and unquoted names
        // Also handles schema-qualified names like `schema`.`table` or schema.table
        if (/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"]?[a-zA-Z0-9_]+[`"]?\s*\.\s*)?[`"]?([a-zA-Z0-9_]+)[`"]?\s*\(/im.test(tsql)) {
            tName = RegExp.$1;
        }
        tName = tName ? tName.replace(/`|"/g, '') : tName;
        return tName;
    },
    findPrimary: function (table, tsql) {
        'use strict';
        var primary, regex = new RegExp('^ALTER\\sSEQUENCE\\s(.*)OWNED\\sBY\\s' + table + '\\.([a-zA-Z0-9_]+)', 'gim');
        if (regex.test(tsql)) {
            primary = RegExp.$2;
        }
        return primary;
    },
    findIndexes: function (table, tsql, type) {
        'use strict';
        var indexes = [], result, regex = /^CREATE\sINDEX\s(.*)\sON\s(.*)\s\((.*)\)/gim;
        if (type === 3) {
            regex = /^CREATE\sINDEX\s(.*)\sON\s(.*)\sUSING\s[a-z]+\s\(([\sa-z,_]+)\)/gim;
        }
        while ((result = regex.exec(tsql)) !== null) {
            var indexN = RegExp.$1, indexT = RegExp.$2, indexF = RegExp.$3;
            indexT = indexT.replace(/`/g, '').replace(/^\s+|\s+$/, '');
            indexF = indexF.replace(/`|ASC|DESC/gi, '').replace(/^\s+|\s+$/, '');
            indexN = indexN.replace(/`/gi, '')
                .replace(/^\s+|\s+$/, '')
                .replace(new RegExp('^' + table + '_', 'i'), '');
            if (table === indexT) {
                indexes.push({
                    name: indexN,
                    columns: indexF,
                    unique: 1
                });
            }
        }
        return indexes;
    },
    findUniqueIndexes: function (table, tsql) {
        'use strict';
        var indexes = [], result, regex = /^CREATE\sUNIQUE\sINDEX\s(.*)\sON\s(.*)\s\((.*)\)/gim;
        while ((result = regex.exec(tsql)) !== null) {
            var indexN = RegExp.$1, indexT = RegExp.$2, indexF = RegExp.$3;
            indexT = indexT.replace(/`/g, '').replace(/^\s+|\s+$/, '');
            indexF = indexF.replace(/`|ASC|DESC/gi, '').replace(/^\s+|\s+$/, '');
            indexN = indexN.replace(/`/gi, '')
                .replace(/^\s+|\s+$/, '')
                .replace(new RegExp('^' + table + '_', 'i'), '');
            if (table === indexT) {
                indexes.push({
                    name: indexN,
                    columns: indexF,
                    unique: 2
                });
            }
        }
        return indexes;
    },
    findFields: function (ssql, dbType) {
        'use strict';
        var fields = [], pkeys = [], indexes = [], uniques = [];
        if (ssql && ssql.length) {
            var i = 0;
            for (var si = 0; si < ssql.length; si++) {
                var field, tsql = ssql[si].replace(/^\s+|\s+$/, '');
                if (/^`([a-zA-Z0-9_]+)`\s+([a-zA-Z0-9(),\s[\]]+)/gi.test(tsql) ||
                    /^"([a-zA-Z0-9_]+)"\s+([a-zA-Z0-9(),\s[\]]+)/gi.test(tsql) ||
                    /^(?!PRIMARY\s|KEY\s|UNIQUE\s|CONSTRAINT\s|CHECK\s|FOREIGN\s)([a-zA-Z0-9_]+)\s+([a-zA-Z0-9(),\s[\]]+)/gi.test(tsql)) {
                    field = {
                        name: RegExp.$1,
                        type: RegExp.$2.trim()
                    };
                    if(field.name === 'id'){
                        continue;
                    }
                    // Extract the base type token (e.g., "varchar(255)", "character varying(100)", "int", "serial")
                    // Handles multi-word types like "character varying" and "double precision"
                    // but stops before keywords like NOT, NULL, DEFAULT, PRIMARY, etc.
                    var fotype = field.type.match(/^[a-zA-Z]+(?:\s+(?:varying|precision|without|with|time|zone))?(?:\s*\([^)]*\))?/i);
                    fotype = fotype ? fotype[0].trim() : field.type;
                    if (/NOT\s+NULL/gi.test(tsql)) {
                        field.null = false;
                        field.default = '';
                    } else {
                        field.null = true;
                    }
                    // Match DEFAULT with quoted strings, numbers, or keywords
                    if (/DEFAULT\s+'([a-zA-Z0-9-\s:_.]+)'/gi.test(tsql)) {
                        field.default = RegExp.$1;
                    } else if (/DEFAULT\s+(-?\d+(?:\.\d+)?)/gi.test(tsql)) {
                        field.default = RegExp.$1;
                    } else if (/DEFAULT\s+(CURRENT_TIMESTAMP|CURRENT_DATE|NOW\(\)|TRUE|FALSE)/gi.test(tsql)) {
                        field.default = RegExp.$1;
                    }
                    if (/[a-zA-Z]+\(([0-9]+)\)/gi.test(fotype)) {
                        field.limit = parseInt(RegExp.$1);
                    }
                    if (/AUTO_INCREMENT/gi.test(tsql) || /AUTOINCREMENT/gi.test(tsql)) {
                      field.auto_increment = true;
                    }
                    // PostgreSQL SERIAL types are auto-incrementing
                    if (/^(big)?serial$/gi.test(fotype.trim())) {
                      field.auto_increment = true;
                    }
                    switch (true) {
                        case /\[\]/gi.test(field.type):
                        case /^array/gi.test(fotype):
                            // PostgreSQL ARRAY columns (e.g. `text[]`, `integer[]`)
                            // map to caminte's JSON type
                            field.type = 'JSON';
                            break;
                        case /varchar/gi.test(fotype):
                        case /^char/gi.test(fotype):
                        case /character\s+varying/gi.test(fotype):
                            field.type = 'String';
                            if (/(?:varying|varchar|char)\s*\((\d+)\)/gi.test(tsql)) {
                                field.limit = parseInt(RegExp.$1);
                            }
                            break;
                        case /^text/gi.test(fotype):
                        case /^mediumtext/gi.test(fotype):
                        case /^longtext/gi.test(fotype):
                            field.type = 'Text';
                            break;
                        case /^enum/gi.test(fotype):
                            field.type = 'String';
                            // Extract enum values for documentation
                            var enumMatch = tsql.match(/enum\s*\(([^)]+)\)/i);
                            if (enumMatch) {
                                field.enumValues = enumMatch[1].replace(/'/g, '').split(',').map(function(v) { return v.trim(); });
                            }
                            break;
                        case /^tinyint/gi.test(fotype):
                        case /^bool/gi.test(fotype):
                            field.type = 'Boolean';
                            break;
                        case /^decimal/gi.test(fotype):
                        case /^numeric/gi.test(fotype):
                        case /^double/gi.test(fotype):
                        case /^real/gi.test(fotype):
                        case /^float/gi.test(fotype):
                        case /^money/gi.test(fotype):
                            field.type = 'Float';
                            field.default = field.default ? parseFloat(field.default) : field.default;
                            break;
                        case /^bigserial/gi.test(fotype):
                        case /^serial/gi.test(fotype):
                        case /^bigint/gi.test(fotype):
                        case /^smallint/gi.test(fotype):
                        case /^mediumint/gi.test(fotype):
                        case /^int/gi.test(fotype):
                        case /^integer/gi.test(fotype):
                            field.type = 'Number';
                            field.limit = field.limit ? field.limit : 11;
                            field.default = field.default ? parseInt(field.default) : field.default;
                            break;
                        case /^uuid/gi.test(fotype):
                            field.type = 'String';
                            field.limit = 36;
                            break;
                        case /^json/gi.test(fotype):
                        case /^jsonb/gi.test(fotype):
                            field.type = 'JSON';
                            break;
                        case /^bytea/gi.test(fotype):
                        case /^blob/gi.test(fotype):
                        case /^binary/gi.test(fotype):
                        case /^varbinary/gi.test(fotype):
                            // caminte has no `Buffer` schema type; use Blob
                            field.type = 'Blob';
                            break;
                        case /^datetime/gi.test(fotype):
                        case /^timestamp/gi.test(fotype):
                        case /^time/gi.test(fotype):
                        case /^date/gi.test(fotype):
                            field.type = 'Date';
                            break;
                        default:
                            field.type = 'String';
                    }

                    if (/PRIMARY\s+KEY/gi.test(tsql)) {
                        if(field.name !== 'id'){
                            pkeys.push(field.name);
                        }
                    }

                    fields.push(field);
                } else if (/^PRIMARY\s+KEY\s+\(([`"',a-zA-Z0-9_\s]+)\)/gi.test(tsql)) {
                    var primary = RegExp.$1;
                    primary = primary.replace(/[`"]/g, '').trim();
                    if(primary !== 'id'){
                        pkeys.push(primary);
                    }
                } else if (/^KEY\s+`([a-zA-Z0-9_]+)`\s+\(([`,a-zA-Z0-9_]+)\)/gi.test(tsql)) {
                    var index = {
                        name: RegExp.$1,
                        columns: RegExp.$2,
                        unique: 1
                    };
                    index.name = index.name.replace(/`/g, '');
                    index.columns = index.columns.replace(/`/g, '');
                    indexes.push(index);
                } else if (/^UNIQUE\s+KEY\s+`([a-zA-Z0-9_]+)`\s+\(([`,a-zA-Z0-9_]+)\)/gi.test(tsql)) {
                    var uindex = {
                        name: RegExp.$1,
                        columns: RegExp.$2,
                        unique: 2
                    };
                    uindex.name = uindex.name.replace(/`/g, '');
                    uindex.columns = uindex.columns.replace(/`/g, '');
                    indexes.push(uindex);
                }
                i++;
            }
        }

        return {
            fields: fields,
            indexes: indexes,
            uniques: uniques,
            pkeys: pkeys
        };
    },
    cleanArray: function (actual) {
        var newArray = [];
        for (var i = 0; i < actual.length; i++) {
            if (actual[i]) {
                newArray.push(actual[i]);
            }
        }
        return newArray;
    },
    arrayUnique: function (array) {
        var a = array.concat();
        for (var i = 0; i < a.length; ++i) {
            for (var j = i + 1; j < a.length; ++j) {
                if (a[i] === a[j])
                    {a.splice(j--, 1);}
            }
        }
        return a;
    }
};