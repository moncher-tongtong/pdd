interface Schema {
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
}

/**
 * Codex는 모든 칸을 꼭 적는 모양만 받아서, 적지 않아도 되는 칸을 비울 수 있는 칸(`null`)으로 옮겨 적어요. 비운 칸은
 * 받은 뒤에 `withoutNulls`로 걷어 내요.
 */
export function strict(schema: Schema): object {
  if (schema.items) return { ...schema, items: strict(schema.items) };
  if (!schema.properties) return schema;
  const fields = Object.entries(schema.properties).map(([key, field]) => [
    key,
    schema.required?.includes(key) ? strict(field) : { anyOf: [strict(field), { type: 'null' }] },
  ]);
  return { ...schema, properties: Object.fromEntries(fields), required: Object.keys(schema.properties) };
}

export function withoutNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNulls);
  if (typeof value !== 'object' || value === null) return value;
  const fields = Object.entries(value).filter(([, item]) => item !== null);
  return Object.fromEntries(fields.map(([key, item]) => [key, withoutNulls(item)]));
}
