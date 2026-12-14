/**
 * OpenAPI 3.0 Specification Generator
 *
 * Generates OpenAPI 3.0 specification from CaminteJS models.
 * Upgraded from Swagger 2.0 to OpenAPI 3.0.
 */
var inflection = require('./inflection');
var fs = require('fs');
var path = require('path');

var schema = {
  define: function (model, fields, ind) {
    ind = ind || {};
    var inst = {
      model: model,
      fields: fields,
      primaryKeys: ind.primaryKeys || [],
      indexes: ind.indexes || {},
      validated: [],
      validate: function (field, callback, params) {},
      validateAsync: function (field, callback, params) {},
      validatesLengthOf: function (name, params) {},
      validatesInclusionOf: function (name, params) {},
      validatesExclusionOf: function (name, params) {},
      validatesNumericalityOf: function (name, params) {},
      validatesUniquenessOf: function (name, params) {}
    };
    inst.validatesPresenceOf = function () {
      for (var a in arguments) {
        if (typeof arguments[a] === 'string') {
          inst.validated.push(arguments[a]);
        }
      }
    };
    inst.prototype = Object.prototype;
    return inst;
  }
};

schema.prototype = Object.prototype;

schema.Text = function Text() {};
schema.JSON = schema.Json = function JSON() {};
schema.Float = function Float() {};
schema.Real = schema.Double = function Real() {};
schema.Int = schema.Integer = function Integer() {};
schema.UUID = schema.Uuid = function UUID() {};
schema.TimeUUID = schema.TimeUuid = function TimeUUID() {};
schema.CounterColumn = function CounterColumn() {};
schema.Blob = schema.Bytes = function Blob() {};

schema.Date = schema.Timestamp = Date;
schema.Boolean = schema.Tinyint = Boolean;
schema.Number = Number;
schema.String = schema.Varchar = String;

var models = {};

/**
 * Convert field type to OpenAPI 3.0 schema object
 * @param {Object} fullField - Field definition
 * @returns {Object} - OpenAPI schema object
 */
function fieldToSchema(fullField) {
  var type = (fullField.type.name || 'string').toString().toLowerCase();
  var schema = {};

  switch (type) {
    case 'number':
      schema.type = 'integer';
      schema.format = (fullField.limit && fullField.limit > 11) ? 'int64' : 'int32';
      break;
    case 'float':
    case 'double':
    case 'real':
      schema.type = 'number';
      schema.format = type === 'real' ? 'double' : type;
      break;
    case 'bool':
    case 'boolean':
      schema.type = 'boolean';
      break;
    case 'date':
      schema.type = 'string';
      schema.format = 'date-time';
      break;
    case 'json':
      schema.type = 'object';
      break;
    default:
      schema.type = 'string';
  }

  if (fullField.limit && schema.type === 'string') {
    schema.maxLength = fullField.limit;
  }
  if (fullField.default !== undefined) {
    schema.default = fullField.default;
  }

  return schema;
}

/**
 * Build OpenAPI 3.0 default specification
 * @returns {Object} - Base OpenAPI spec
 */
function buildDefaultSpec() {
  return {
    'openapi': '3.0.3',
    'info': {
      'title': 'Service API',
      'description': 'Service API',
      'version': '1.0.0',
      'termsOfService': 'http://example.com/terms/',
      'contact': {
        'email': 'api@example.com'
      },
      'license': {
        'name': 'Apache 2.0',
        'url': 'http://www.apache.org/licenses/LICENSE-2.0.html'
      }
    },
    'servers': [
      {
        'url': 'http://api.example.com/v1',
        'description': 'API Server'
      }
    ],
    'paths': {},
    'components': {
      'schemas': {
        'Error': {
          'type': 'object',
          'properties': {
            'statusCode': {
              'type': 'integer',
              'format': 'int32'
            },
            'message': {
              'type': 'string'
            },
            'error': {
              'type': 'string'
            },
            'attributes': {
              'type': 'object'
            }
          }
        },
        'Count': {
          'type': 'object',
          'properties': {
            'count': {
              'type': 'integer',
              'format': 'int32'
            }
          }
        }
      },
      'parameters': {
        'skip': {
          'name': 'skip',
          'in': 'query',
          'description': 'Skip number of rows from ordered list',
          'schema': {
            'type': 'integer',
            'format': 'int32',
            'minimum': 0,
            'default': 0
          }
        },
        'limit': {
          'name': 'limit',
          'in': 'query',
          'description': 'Select number of rows from ordered list',
          'schema': {
            'type': 'integer',
            'format': 'int32',
            'minimum': 0,
            'maximum': 100,
            'default': 20
          }
        },
        'search': {
          'name': 'search',
          'in': 'query',
          'description': 'Search condition',
          'schema': {
            'type': 'string'
          }
        },
        'sort': {
          'name': 'sort',
          'in': 'query',
          'description': 'Sort order condition',
          'schema': {
            'type': 'string'
          }
        }
      },
      'responses': {
        'NotFound': {
          'description': 'Not found',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/Error'
              }
            }
          }
        },
        'BadRequest': {
          'description': 'Bad request',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/Error'
              }
            }
          }
        },
        'ValidationError': {
          'description': 'Validation exception',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/Error'
              }
            }
          }
        },
        'ServerError': {
          'description': 'Internal server error',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/Error'
              }
            }
          }
        }
      }
    }
  };
}

/**
 * Build paths for a model
 * @param {string} modelName - Model name
 * @param {string} modelLower - Lowercase model name
 * @param {string} modelPlural - Pluralized model name
 * @param {string} apiPath - API path prefix
 * @returns {Object} - Paths object
 */
function buildModelPaths(modelName, modelLower, modelPlural, apiPath) {
  var paths = {};
  var idParam = modelLower + '_id';
  var requestBodyFields = {};
  var requiredFields = [];
  var model = models[modelName];

  // Build request body properties from model fields
  for (var field in model.fields) {
    var fullField = model.fields[field];
    if (fullField.type) {
      requestBodyFields[field] = fieldToSchema(fullField);
      requestBodyFields[field].description = 'Description for field ' + field;
      if (model.validated.indexOf(field) !== -1) {
        requiredFields.push(field);
      }
    }
  }

  var requestBody = {
    'required': true,
    'content': {
      'application/json': {
        'schema': {
          'type': 'object',
          'properties': requestBodyFields
        }
      },
      'application/x-www-form-urlencoded': {
        'schema': {
          'type': 'object',
          'properties': requestBodyFields
        }
      }
    }
  };

  if (requiredFields.length > 0) {
    requestBody.content['application/json'].schema.required = requiredFields;
    requestBody.content['application/x-www-form-urlencoded'].schema.required = requiredFields;
  }

  // Collection endpoints: POST and GET /models
  paths[apiPath] = {
    'post': {
      'summary': 'Create ' + modelName,
      'description': 'Create a new ' + modelLower,
      'operationId': 'create' + modelName,
      'tags': [modelPlural],
      'requestBody': requestBody,
      'responses': {
        '201': {
          'description': 'Created successfully',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/' + modelName
              }
            }
          }
        },
        '422': { '$ref': '#/components/responses/ValidationError' },
        '400': { '$ref': '#/components/responses/BadRequest' },
        '500': { '$ref': '#/components/responses/ServerError' }
      }
    },
    'get': {
      'summary': inflection.pluralize(modelName) + ' List',
      'description': 'Get list of ' + modelPlural,
      'operationId': 'find' + inflection.camelize(modelPlural),
      'tags': [modelPlural],
      'parameters': [
        { '$ref': '#/components/parameters/skip' },
        { '$ref': '#/components/parameters/limit' },
        { '$ref': '#/components/parameters/search' },
        { '$ref': '#/components/parameters/sort' },
        {
          'name': idParam,
          'in': 'query',
          'description': 'Filter by ' + modelLower + ' ID',
          'schema': {
            'type': 'integer',
            'format': 'int64'
          }
        }
      ],
      'responses': {
        '200': {
          'description': 'An array of ' + modelPlural,
          'content': {
            'application/json': {
              'schema': {
                'type': 'array',
                'items': {
                  '$ref': '#/components/schemas/' + modelName
                }
              }
            }
          }
        },
        '400': { '$ref': '#/components/responses/BadRequest' },
        '500': { '$ref': '#/components/responses/ServerError' }
      }
    }
  };

  // Truncate endpoint: DELETE /models/truncate
  paths[apiPath + '/truncate'] = {
    'delete': {
      'summary': 'Truncate all ' + modelPlural,
      'description': 'Delete all ' + modelPlural,
      'operationId': 'truncate' + inflection.camelize(modelPlural),
      'tags': [modelPlural],
      'responses': {
        '204': { 'description': 'All records deleted' },
        '400': { '$ref': '#/components/responses/BadRequest' },
        '500': { '$ref': '#/components/responses/ServerError' }
      }
    }
  };

  // Single resource endpoints: GET, PUT, DELETE /models/{id}
  paths[apiPath + '/{' + idParam + '}'] = {
    'get': {
      'summary': 'Get ' + modelLower + ' by ID',
      'description': 'Returns a single ' + modelLower,
      'operationId': 'get' + modelName + 'ById',
      'tags': [modelPlural],
      'parameters': [
        { '$ref': '#/components/parameters/' + idParam }
      ],
      'responses': {
        '200': {
          'description': 'Successful operation',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/' + modelName
              }
            }
          }
        },
        '404': { '$ref': '#/components/responses/NotFound' },
        '400': { '$ref': '#/components/responses/BadRequest' },
        '500': { '$ref': '#/components/responses/ServerError' }
      }
    },
    'put': {
      'summary': 'Update ' + modelLower,
      'description': 'Update an existing ' + modelLower,
      'operationId': 'update' + modelName + 'ById',
      'tags': [modelPlural],
      'parameters': [
        { '$ref': '#/components/parameters/' + idParam }
      ],
      'requestBody': requestBody,
      'responses': {
        '200': {
          'description': 'Updated successfully',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/' + modelName
              }
            }
          }
        },
        '404': { '$ref': '#/components/responses/NotFound' },
        '400': { '$ref': '#/components/responses/BadRequest' },
        '422': { '$ref': '#/components/responses/ValidationError' },
        '500': { '$ref': '#/components/responses/ServerError' }
      }
    },
    'delete': {
      'summary': 'Delete ' + modelLower,
      'description': 'Delete ' + modelLower + ' by ID',
      'operationId': 'delete' + modelName + 'ById',
      'tags': [modelPlural],
      'parameters': [
        { '$ref': '#/components/parameters/' + idParam }
      ],
      'responses': {
        '204': { 'description': 'Deleted successfully' },
        '404': { '$ref': '#/components/responses/NotFound' },
        '400': { '$ref': '#/components/responses/BadRequest' }
      }
    }
  };

  // Empty model endpoint: GET /models/new
  paths[apiPath + '/new'] = {
    'get': {
      'summary': 'Get empty ' + modelLower,
      'description': 'Returns an empty ' + modelLower + ' template',
      'operationId': 'empty' + modelName,
      'tags': [modelPlural],
      'responses': {
        '200': {
          'description': 'Successful operation',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/' + modelName
              }
            }
          }
        },
        '500': { '$ref': '#/components/responses/ServerError' }
      }
    }
  };

  // Count endpoint: GET /models/count
  paths[apiPath + '/count'] = {
    'get': {
      'summary': 'Count ' + modelPlural,
      'description': 'Returns total count of ' + modelPlural,
      'operationId': 'count' + inflection.camelize(modelPlural),
      'tags': [modelPlural],
      'responses': {
        '200': {
          'description': 'Successful operation',
          'content': {
            'application/json': {
              'schema': {
                '$ref': '#/components/schemas/Count'
              }
            }
          }
        },
        '500': { '$ref': '#/components/responses/ServerError' }
      }
    }
  };

  return paths;
}

module.exports.createSwagger = function (dstpath, opts) {
  var dryRun = !!(opts && opts.dryRun);
  var spec = buildDefaultSpec();
  var modelDir = path.resolve(dstpath + 'models');
  var modelList;
  try {
    modelList = fs.readdirSync(modelDir);
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error('Models directory not found: ' + modelDir
        + '. Create models first, e.g. run `caminte -m <modelname>` before generating swagger.',
        { cause: err });
    }
    throw err;
  }

  for (var m = 0; m < modelList.length; m++) {
    var modelFileName = modelList[m];
    if (/Model\.(js|ts|mjs)$/i.test(modelFileName)) {
      var modelPath = modelDir + '/' + modelFileName;
      var modelName = modelFileName.replace(/Model\.(js|ts|mjs)$/i, '');
      var modelLower = modelName.toString().toLowerCase();
      var modelPlural = inflection.pluralize(modelLower);
      var apiPath = '/' + modelPlural;
      var modelModule;
      try {
        modelModule = require(modelPath);
      } catch (err) {
        // e.g. TypeScript models require a transpiler/runtime support
        console.warn('   \x1b[33mwarning\x1b[0m : skipping model file ' + modelFileName + ' (cannot load: ' + err.message + ')');
        continue;
      }
      // Support CommonJS (module.exports = fn) and ESM (export default fn)
      var defineModel = typeof modelModule === 'function' ? modelModule
        : (modelModule && typeof modelModule.default === 'function' ? modelModule.default : null);
      if (!defineModel) {
        console.warn('   \x1b[33mwarning\x1b[0m : skipping model file ' + modelFileName + ' (no model definition export found)');
        continue;
      }
      models[modelName] = defineModel(schema);

      // Build schema definition from model fields
      var schemaProperties = {};
      var model = models[modelName];
      for (var field in model.fields) {
        var fullField = model.fields[field];
        if (fullField.type) {
          schemaProperties[field] = fieldToSchema(fullField);
          schemaProperties[field].description = 'Description for field ' + field;
        }
      }

      spec.components.schemas[modelName] = {
        'type': 'object',
        'properties': schemaProperties
      };

      // Add ID parameter for this model
      var idParam = modelLower + '_id';
      spec.components.parameters[idParam] = {
        'name': idParam,
        'in': 'path',
        'description': 'The unique identifier for ' + modelName,
        'required': true,
        'schema': {
          'type': 'integer',
          'format': 'int64'
        }
      };

      // Build and merge paths
      var modelPaths = buildModelPaths(modelName, modelLower, modelPlural, apiPath);
      for (var pathKey in modelPaths) {
        spec.paths[pathKey] = modelPaths[pathKey];
      }
    }
  }

  if (dryRun) {
    console.log('   \x1b[33m[dry-run] would create\x1b[0m : ' + dstpath + 'swagger.json');
  } else {
    fs.writeFileSync(dstpath + 'swagger.json', JSON.stringify(spec, null, 2), 'utf8');
    console.log('generated ' + dstpath + 'swagger.json');
  }
};

// Export for testing
module.exports._buildDefaultSpec = buildDefaultSpec;
module.exports._fieldToSchema = fieldToSchema;
module.exports._schema = schema;
