import type { JsonSchema, JsonType } from './action-types';

export type SchemaIssue = { field: string; reason: string; value: unknown };

export type SchemaCheckOptions = { refuseUnknownArguments: boolean };

type Checker = (schema: JsonSchema, value: unknown, field: string, options: SchemaCheckOptions) => SchemaIssue[];

const ROOT_FIELD = '(arguments)';

const TYPE_TESTS: Readonly<Record<JsonType, (value: unknown) => boolean>> = {
  string: (value) => typeof value === 'string',
  number: (value) => typeof value === 'number' && Number.isFinite(value),
  integer: (value) => Number.isInteger(value),
  boolean: (value) => typeof value === 'boolean',
  object: (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
  array: (value) => Array.isArray(value),
  null: (value) => value === null,
};

const ANNOTATIONS = new Set(['type', 'description', 'title', 'default', 'examples', '$schema']);

function isObject(value: unknown): value is Record<string, unknown> {
  return TYPE_TESTS.object(value);
}

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
  if (isObject(a) && isObject(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => sameValue(a[key], b[key]));
  }
  return false;
}

function childField(parent: string, key: string): string {
  return parent === ROOT_FIELD ? key : `${parent}.${key}`;
}

function issue(field: string, reason: string, value: unknown): SchemaIssue[] {
  return [{ field, reason, value }];
}

function numberBound(test: (value: number, bound: number) => boolean, words: string, key: keyof JsonSchema): Checker {
  return (schema, value, field) => {
    const bound = schema[key] as number;
    return typeof value === 'number' && !test(value, bound) ? issue(field, `must be ${words} ${bound}`, value) : [];
  };
}

function lengthBound(
  measure: (value: unknown) => number | null,
  test: (length: number, bound: number) => boolean,
  words: string,
  unit: string,
  key: keyof JsonSchema,
): Checker {
  return (schema, value, field) => {
    const bound = schema[key] as number;
    const length = measure(value);
    return length !== null && !test(length, bound) ? issue(field, `must have ${words} ${bound} ${unit}`, value) : [];
  };
}

const stringLength = (value: unknown): number | null => (typeof value === 'string' ? [...value].length : null);
const arrayLength = (value: unknown): number | null => (Array.isArray(value) ? value.length : null);
const atLeast = (a: number, b: number): boolean => a >= b;
const atMost = (a: number, b: number): boolean => a <= b;

const CHECKERS: Readonly<Record<string, Checker>> = {
  enum: (schema, value, field) =>
    (schema.enum ?? []).some((option) => sameValue(option, value))
      ? []
      : issue(field, `must be one of ${(schema.enum ?? []).map((option) => JSON.stringify(option)).join(', ')}`, value),
  const: (schema, value, field) =>
    sameValue(schema.const, value) ? [] : issue(field, `must be ${JSON.stringify(schema.const)}`, value),
  minimum: numberBound(atLeast, 'at least', 'minimum'),
  maximum: numberBound(atMost, 'at most', 'maximum'),
  exclusiveMinimum: numberBound((a, b) => a > b, 'more than', 'exclusiveMinimum'),
  exclusiveMaximum: numberBound((a, b) => a < b, 'less than', 'exclusiveMaximum'),
  multipleOf: numberBound((a, b) => Number.isInteger(a / b), 'a multiple of', 'multipleOf'),
  minLength: lengthBound(stringLength, atLeast, 'at least', 'characters', 'minLength'),
  maxLength: lengthBound(stringLength, atMost, 'at most', 'characters', 'maxLength'),
  minItems: lengthBound(arrayLength, atLeast, 'at least', 'items', 'minItems'),
  maxItems: lengthBound(arrayLength, atMost, 'at most', 'items', 'maxItems'),
  pattern: (schema, value, field) =>
    typeof value === 'string' && !new RegExp(schema.pattern ?? '', 'u').test(value)
      ? issue(field, `must match the pattern ${schema.pattern}`, value)
      : [],
  required: (schema, value, field) =>
    isObject(value)
      ? (schema.required ?? [])
          .filter((key) => !Object.prototype.hasOwnProperty.call(value, key))
          .flatMap((key) => issue(childField(field, key), 'is required', undefined))
      : [],
  properties: (schema, value, field, options) =>
    isObject(value)
      ? Object.entries(schema.properties ?? {})
          .filter(([key]) => Object.prototype.hasOwnProperty.call(value, key))
          .flatMap(([key, child]) => checkValue(child, value[key], childField(field, key), options))
      : [],
  additionalProperties: (schema, value, field) =>
    isObject(value) && schema.additionalProperties === false ? unknownKeys(schema, value, field) : [],
  items: (schema, value, field, options) =>
    Array.isArray(value) && schema.items
      ? value.flatMap((item, i) => checkValue(schema.items as JsonSchema, item, `${field}[${i}]`, options))
      : [],
};

function unknownKeys(schema: JsonSchema, value: Record<string, unknown>, field: string): SchemaIssue[] {
  const known = schema.properties ?? {};
  return Object.keys(value)
    .filter((key) => !Object.prototype.hasOwnProperty.call(known, key))
    .flatMap((key) => issue(childField(field, key), 'is not a parameter of this action', value[key]));
}

function typeIssue(schema: JsonSchema, value: unknown, field: string): SchemaIssue[] {
  if (schema.type === undefined) return [];
  const types: readonly JsonType[] = typeof schema.type === 'string' ? [schema.type] : schema.type;
  return types.some((type) => TYPE_TESTS[type](value))
    ? []
    : issue(field, `must be ${types.map(withArticle).join(' or ')}, got ${describeType(value)}`, value);
}

function withArticle(word: string): string {
  if (word === 'null') return word;
  return /^[aeiou]/.test(word) ? `an ${word}` : `a ${word}`;
}

function describeType(value: unknown): string {
  if (value === null) return 'null';
  return withArticle(Array.isArray(value) ? 'array' : typeof value);
}

function implicitClosed(schema: JsonSchema, value: unknown, field: string, options: SchemaCheckOptions): SchemaIssue[] {
  const closes = options.refuseUnknownArguments && schema.properties !== undefined && schema.additionalProperties === undefined;
  return closes && isObject(value) ? unknownKeys(schema, value, field) : [];
}

export function checkValue(schema: JsonSchema, value: unknown, field: string, options: SchemaCheckOptions): SchemaIssue[] {
  const wrongType = typeIssue(schema, value, field);
  if (wrongType.length > 0) return wrongType;
  const keywordIssues = Object.keys(schema)
    .map((key) => CHECKERS[key])
    .filter((checker): checker is Checker => checker !== undefined)
    .flatMap((checker) => checker(schema, value, field, options));
  return [...keywordIssues, ...implicitClosed(schema, value, field, options)];
}

export function checkArguments(schema: JsonSchema, value: unknown, options: SchemaCheckOptions): SchemaIssue[] {
  return checkValue(schema, value, ROOT_FIELD, options);
}

export function unsupportedKeywords(schema: JsonSchema, path: string): string[] {
  const own = Object.keys(schema)
    .filter((key) => CHECKERS[key] === undefined && !ANNOTATIONS.has(key))
    .map((key) => `${path}: the keyword "${key}" is not supported, so it could not be enforced`);
  const children = Object.entries(schema.properties ?? {}).flatMap(([key, child]) =>
    unsupportedKeywords(child, `${path}.${key}`),
  );
  const items = schema.items ? unsupportedKeywords(schema.items, `${path}[]`) : [];
  return [...own, ...children, ...items];
}
