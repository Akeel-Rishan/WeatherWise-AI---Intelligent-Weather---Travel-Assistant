import type { JsonSchema } from './types.js';

const constraints = [
  'type',
  'description',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
  'enum',
  'minItems',
  'maxItems',
  'pattern',
];
function isObject(value: unknown): value is JsonSchema {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function toGeminiSchema(root: JsonSchema): JsonSchema {
  function convert(schema: JsonSchema, visited = new Set<string>()): JsonSchema {
    const ref = schema.$ref;
    if (typeof ref === 'string') {
      if (!ref.startsWith('#/') || visited.has(ref))
        throw new Error('Unsupported schema reference');
      const target = ref
        .slice(2)
        .split('/')
        .reduce<unknown>(
          (node, segment) =>
            isObject(node) ? node[segment.replaceAll('~1', '/').replaceAll('~0', '~')] : undefined,
          root,
        );
      if (!isObject(target)) throw new Error('Unresolved schema reference');
      return convert(
        {
          ...target,
          ...Object.fromEntries(Object.entries(schema).filter(([key]) => key !== '$ref')),
        },
        new Set([...visited, ref]),
      );
    }
    if ('anyOf' in schema || 'oneOf' in schema || 'allOf' in schema)
      throw new Error('Use plain object schemas without combinators');
    const output = Object.fromEntries(
      constraints.filter((key) => key in schema).map((key) => [key, schema[key]]),
    );
    if (Array.isArray(schema.required) && schema.required.length) output.required = schema.required;
    if (isObject(schema.properties))
      output.properties = Object.fromEntries(
        Object.entries(schema.properties).map(([key, node]) => {
          if (!isObject(node)) throw new Error('Invalid property schema');
          return [key, convert(node, visited)];
        }),
      );
    if (isObject(schema.items)) output.items = convert(schema.items, visited);
    return output;
  }
  if (root.type !== 'object') throw new Error('Tool parameters must be an object');
  return convert(root);
}
