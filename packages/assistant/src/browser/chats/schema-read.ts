import type { SchemaNode } from './chat-schema';

export type SchemaRoot = SchemaNode & { readonly $defs?: Readonly<Record<string, SchemaNode>> };

const TYPE_TESTS: Readonly<Record<string, (value: unknown) => boolean>> = {
  string: (value) => typeof value === 'string',
  number: (value) => typeof value === 'number' && Number.isFinite(value),
  integer: (value) => Number.isInteger(value),
  boolean: (value) => typeof value === 'boolean',
  object: (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
  array: (value) => Array.isArray(value),
  null: (value) => value === null,
};

const REF_START = '#/$defs/';

function typesOf(node: SchemaNode): readonly string[] {
  if (node.type === undefined) return [];
  return typeof node.type === 'string' ? [node.type] : node.type;
}

export function schemaProblems(root: SchemaRoot, value: unknown, limit = 20): string[] {
  const problems: string[] = [];

  function note(path: string, words: string): void {
    if (problems.length < limit) problems.push(`${path || 'file'} ${words}`);
  }

  function resolve(node: SchemaNode): SchemaNode | null {
    if (node.$ref === undefined) return node;
    return node.$ref.startsWith(REF_START) ? (root.$defs?.[node.$ref.slice(REF_START.length)] ?? null) : null;
  }

  function checkObject(node: SchemaNode, item: Record<string, unknown>, path: string): void {
    for (const key of node.required ?? []) if (!(key in item)) note(`${path}.${key}`, 'is missing');
    for (const [key, child] of Object.entries(item)) {
      const known = node.properties?.[key];
      if (known) check(known, child, `${path}.${key}`);
      else if (node.additionalProperties === false) note(`${path}.${key}`, 'is not a known field');
      else if (typeof node.additionalProperties === 'object') check(node.additionalProperties, child, `${path}.${key}`);
    }
  }

  function check(given: SchemaNode, item: unknown, path: string): void {
    if (problems.length >= limit) return;
    const node = resolve(given);
    if (!node) return note(path, 'points at an unknown part of the schema');
    if ('const' in node && item !== node.const) return note(path, `must be ${JSON.stringify(node.const)}`);
    if (node.enum && !node.enum.includes(item)) return note(path, `must be one of ${JSON.stringify(node.enum)}`);
    const types = typesOf(node);
    if (types.length > 0 && !types.some((type) => TYPE_TESTS[type]?.(item))) return note(path, `must be ${types.join(' or ')}`);
    if (node.minimum !== undefined && typeof item === 'number' && item < node.minimum) return note(path, `must be at least ${node.minimum}`);
    if (node.maxLength !== undefined && typeof item === 'string' && item.length > node.maxLength) return note(path, `must be at most ${node.maxLength} characters`);
    if (node.pattern !== undefined && typeof item === 'string' && !new RegExp(node.pattern).test(item)) return note(path, 'does not have the form it must have');
    if (Array.isArray(item)) {
      if (node.items) item.forEach((child, index) => check(node.items!, child, `${path}[${index}]`));
      return;
    }
    if (TYPE_TESTS.object!(item)) checkObject(node, item as Record<string, unknown>, path);
  }

  check(root, value, '');
  return problems;
}
