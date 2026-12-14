/**
 * Input validation module for caminte-cli
 * Prevents code injection and other security vulnerabilities
 */

var path = require('path');

/**
 * Whitelist of characters allowed in validated file paths (applied to the
 * normalized path as a whole): letters, digits, dot, underscore, dash,
 * slash, backslash and space.
 */
var PATH_WHITELIST = /^[A-Za-z0-9._\-/\\ ]+$/;

/**
 * SQL reserved keywords that should not be used as model/field names
 */
var SQL_RESERVED_KEYWORDS = [
    'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER',
    'TRUNCATE', 'UNION', 'JOIN', 'WHERE', 'ORDER', 'GROUP', 'HAVING',
    'LIMIT', 'OFFSET', 'AND', 'OR', 'NOT', 'NULL', 'TRUE', 'FALSE',
    'IN', 'BETWEEN', 'LIKE', 'EXISTS', 'DISTINCT', 'AS', 'FROM',
    'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'NATURAL',
    'INDEX', 'TABLE', 'DATABASE', 'SCHEMA', 'VIEW', 'TRIGGER',
    'PROCEDURE', 'FUNCTION', 'PRIMARY', 'FOREIGN', 'KEY', 'REFERENCES',
    'UNIQUE', 'CONSTRAINT', 'DEFAULT', 'CHECK', 'CASCADE', 'RESTRICT',
    'SET', 'VALUES', 'INTO', 'GRANT', 'REVOKE', 'COMMIT', 'ROLLBACK',
    'TRANSACTION', 'BEGIN', 'END', 'IF', 'WHILE', 'CASE', 'THEN',
    'ELSE', 'WHEN', 'EXEC', 'EXECUTE', 'RETURN'
];

/**
 * Dangerous patterns that could indicate code injection attempts.
 * NOTE: no `g` flag on purpose - these regexes are reused with .test(),
 * and a `g` flag would make them stateful (lastIndex) between calls.
 */
var DANGEROUS_PATTERNS = [
    /--/,           // SQL comment
    /\/\*/,         // Multi-line comment start
    /\*\//,         // Multi-line comment end
    /;/,            // Statement separator
    /'/,            // Single quote (outside of strings)
    /"/,            // Double quote (outside of strings)
    /\\/,           // Backslash
    /\$\{/,         // Template literal injection
    /<%/,           // EJS template injection
    /%>/,           // EJS template injection
    /\|\|/,         // Shell command chaining
    /&&/,           // Shell command chaining
    /`/             // Backtick (command substitution)
];

/**
 * Validate a model name
 * @param {string} name - The model name to validate
 * @returns {Object} - {valid: boolean, error: string}
 */
function validateModelName(name) {
    if (!name || typeof name !== 'string') {
        return { valid: false, error: 'Model name must be a non-empty string' };
    }

    // Check length
    if (name.length > 64) {
        return { valid: false, error: 'Model name too long (max 64 characters)' };
    }

    // Check for SQL reserved keywords (case-insensitive)
    var upperName = name.toUpperCase();
    if (SQL_RESERVED_KEYWORDS.indexOf(upperName) !== -1) {
        return { valid: false, error: 'Model name cannot be a SQL reserved keyword' };
    }

    // Check for dangerous patterns
    for (var i = 0; i < DANGEROUS_PATTERNS.length; i++) {
        if (DANGEROUS_PATTERNS[i].test(name)) {
            return { valid: false, error: 'Model name contains dangerous characters' };
        }
    }

    // Check valid JavaScript identifier pattern (allowing letters, digits, underscore, $)
    // Must start with letter, underscore, or $
    if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name)) {
        return { valid: false, error: 'Model name must be a valid JavaScript identifier' };
    }

    return { valid: true };
}

/**
 * Validate a field name
 * @param {string} name - The field name to validate
 * @returns {Object} - {valid: boolean, error: string}
 */
function validateFieldName(name) {
    if (!name || typeof name !== 'string') {
        return { valid: false, error: 'Field name must be a non-empty string' };
    }

    // Check length
    if (name.length > 64) {
        return { valid: false, error: 'Field name too long (max 64 characters)' };
    }

    // Check for SQL reserved keywords (case-insensitive)
    var upperName = name.toUpperCase();
    if (SQL_RESERVED_KEYWORDS.indexOf(upperName) !== -1) {
        return { valid: false, error: 'Field name cannot be a SQL reserved keyword: ' + name };
    }

    // Check for dangerous patterns
    for (var i = 0; i < DANGEROUS_PATTERNS.length; i++) {
        if (DANGEROUS_PATTERNS[i].test(name)) {
            return { valid: false, error: 'Field name contains dangerous characters' };
        }
    }

    // Check valid JavaScript identifier pattern
    if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name)) {
        return { valid: false, error: 'Field name must be a valid JavaScript identifier: ' + name };
    }

    return { valid: true };
}

/**
 * Validate a file path to prevent directory traversal
 * @param {string} filePath - The file path to validate
 * @returns {Object} - {valid: boolean, error: string, sanitized: string}
 */
function validateFilePath(filePath) {
    if (!filePath || typeof filePath !== 'string') {
        return { valid: false, error: 'File path must be a non-empty string' };
    }

    // Check for directory traversal attempts
    if (filePath.indexOf('..') !== -1) {
        return { valid: false, error: 'File path cannot contain parent directory references (..)' };
    }

    // Check for absolute paths (only allow relative paths for safety)
    if (path.isAbsolute(filePath)) {
        return { valid: false, error: 'Absolute paths are not allowed for security reasons' };
    }

    // Check for dangerous patterns
    for (var i = 0; i < DANGEROUS_PATTERNS.length; i++) {
        if (DANGEROUS_PATTERNS[i].test(filePath)) {
            return { valid: false, error: 'File path contains dangerous characters' };
        }
    }

    // Normalize the path
    var normalized = path.normalize(filePath).replace(/^\.?\//, '');

    // Double-check normalization didn't introduce .. at the start
    if (normalized.indexOf('..') === 0) {
        return { valid: false, error: 'File path normalization failed' };
    }

    // Final whitelist check: only allow safe characters in every path segment.
    // This is the last line of defense - even if an earlier check is ever
    // loosened, nothing outside [A-Za-z0-9 ._-/\\] can pass.
    // `./` is the current directory itself: path.normalize turns it into an
    // empty string on Linux and macOS (".\\" on Windows), and that is a path
    if (normalized && !PATH_WHITELIST.test(normalized)) {
        return { valid: false, error: 'File path contains characters outside the allowed set' };
    }

    return { valid: true, sanitized: normalized };
}

/**
 * Sanitize a value for use in template output
 * @param {*} value - The value to sanitize
 * @returns {string} - Sanitized string
 */
function sanitizeForTemplate(value) {
    if (value === null || value === undefined) {
        return '';
    }

    var str = String(value);

    // Escape HTML entities to prevent XSS
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
}

/**
 * Validate and sanitize multiple field names
 * @param {Array} fieldNames - Array of field names
 * @returns {Object} - {valid: boolean, errors: Array, sanitized: Array}
 */
function validateFieldNames(fieldNames) {
    var errors = [];
    var sanitized = [];

    if (!Array.isArray(fieldNames)) {
        return { valid: false, errors: ['Field names must be an array'] };
    }

    for (var i = 0; i < fieldNames.length; i++) {
        var result = validateFieldName(fieldNames[i]);
        if (result.valid) {
            sanitized.push(fieldNames[i]);
        } else {
            errors.push('Field "' + fieldNames[i] + '": ' + result.error);
        }
    }

    return {
        valid: errors.length === 0,
        errors: errors,
        sanitized: sanitized
    };
}

/**
 * Validate an application name
 * @param {string} name - The application name to validate
 * @returns {Object} - {valid: boolean, error: string}
 */
function validateApplicationName(name) {
    if (!name || typeof name !== 'string') {
        return { valid: false, error: 'Application name must be a non-empty string' };
    }

    // Check length
    if (name.length > 64) {
        return { valid: false, error: 'Application name too long (max 64 characters)' };
    }

    // Check for dangerous patterns
    for (var i = 0; i < DANGEROUS_PATTERNS.length; i++) {
        if (DANGEROUS_PATTERNS[i].test(name)) {
            return { valid: false, error: 'Application name contains dangerous characters' };
        }
    }

    // Check valid pattern (alphanumeric, hyphens, underscores)
    if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
        return { valid: false, error: 'Application name can only contain letters, numbers, hyphens, and underscores' };
    }

    return { valid: true };
}

// Export the validation functions
module.exports = {
    validateModelName: validateModelName,
    validateFieldName: validateFieldName,
    validateFilePath: validateFilePath,
    validateFieldNames: validateFieldNames,
    validateApplicationName: validateApplicationName,
    sanitizeForTemplate: sanitizeForTemplate,
    SQL_RESERVED_KEYWORDS: SQL_RESERVED_KEYWORDS,
    PATH_WHITELIST: PATH_WHITELIST
};
