import type { OpenAPIObject } from '@nestjs/swagger';

export type Method = 'get' | 'post' | 'put' | 'delete';

/** 문서가 글의 모양을 적는 칸 가운데 여기서 보는 것이에요. */
interface Schema {
  $ref?: string;
  allOf?: Schema[];
  enum?: string[];
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
}

export interface Call {
  method: Method;
  /** `/api/ideas/{id}`처럼 id의 자리를 비워 둔 주소예요. */
  path: string;
  body?: object;
}

/** 꼭 적어야 하는 칸을 모두 채운 글이에요. 글이 모자라서가 아니라 id 때문에 받지 않는지 보게 해요. */
function sample(schema: Schema, schemas: Record<string, Schema>): unknown {
  const named = schema.$ref ? schemas[schema.$ref.split('/').at(-1)!] : schema.allOf?.[0];
  if (named) return sample(named, schemas);
  if (schema.enum) return schema.enum[0];
  if (schema.type === 'array') return [sample(schema.items!, schemas)];
  if (schema.type === 'object')
    return Object.fromEntries(
      (schema.required ?? []).map((name) => [name, sample(schema.properties![name], schemas)]),
    );
  return { string: 'x', number: 1, boolean: true }[schema.type!];
}

/** 문서에 적힌 모든 요청이에요. 주소 뒤에 꼭 붙여야 하는 값도 id로 봐요. */
export const callsOf = ({ paths, components }: OpenAPIObject, at = ''): Call[] =>
  Object.entries(paths).flatMap(([path, { get, post, put, delete: remove }]) =>
    Object.entries({ get, post, put, delete: remove }).flatMap(([method, operation]) => {
      if (!operation) return [];
      const parameters = (operation.parameters ?? []) as { in: string; name: string; required?: boolean }[];
      const asked = parameters.filter((parameter) => parameter.in === 'query' && parameter.required);
      const form = operation.requestBody as { content: Record<string, { schema: Schema }> } | undefined;
      const schema = form?.content['application/json'].schema;
      return {
        method: method as Method,
        path: [at + path, ...asked.map(({ name }) => `${name}={${name}}`)].join('?'),
        body: schema && (sample(schema, components!.schemas as Record<string, Schema>) as object),
      };
    }),
  );

/** 주소에 비워 둔 자리를 채워요. `idAt`은 자리 바로 앞에 오는 말과 몇 번째 자리인지를 받아요. */
export function addressed(path: string, idAt: (before: string, index: number) => string): string {
  let index = 0;
  return path.replace(
    /(\w+)([/=])\{\w+\}/g,
    (_, before: string, sign: string) => before + sign + idAt(before, index++),
  );
}
