import { createRoute, z } from '@hono/zod-openapi';
import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Core } from '../../core/core.ts';
import { json, routes } from '../../core/routes.ts';
import { HelloStore } from './hello.store.ts';

const Greeting = z.object({ text: z.string(), count: z.int() }).openapi('Greeting');

export type Greeting = z.infer<typeof Greeting>;

const sayHello = createRoute({
  operationId: 'sayHello',
  tags: ['Hello'],
  method: 'post',
  path: '/hello',
  responses: { 200: json(Greeting, '인사말과 몇 번째 인사인지예요.') },
});

export function helloRoutes(core: Core): OpenAPIHono {
  const store = new HelloStore(core);
  return routes().openapi(sayHello, async (context) => context.json(await store.greet(), 200));
}
