import { createRoute, z } from '@hono/zod-openapi';
import type { OpenAPIHono } from '@hono/zod-openapi';
import type { Core } from '../../core/core.ts';
import { live } from '../../core/live.ts';
import { liveJson, routes } from '../../core/routes.ts';
import { ChatStore } from './chat.store.ts';

const Message = z.object({ id: z.int(), text: z.string() }).openapi('Message');

export type Message = z.infer<typeof Message>;

const watchMessages = createRoute({
  operationId: 'watchMessages',
  tags: ['Chat'],
  method: 'get',
  path: '/messages',
  responses: { 200: liveJson(z.array(Message), '지금까지의 말이에요.') },
});

const sendMessage = createRoute({
  operationId: 'sendMessage',
  tags: ['Chat'],
  method: 'post',
  path: '/messages',
  request: {
    body: {
      required: true,
      content: {
        'application/json': {
          schema: z.object({ text: z.string().min(1, '할 말을 적어요.') }),
        },
      },
    },
  },
  responses: { 204: { description: '보냈어요.' } },
});

export function chatRoutes(core: Core): OpenAPIHono {
  const store = new ChatStore(core);
  return routes()
    .openapi(watchMessages, () => live(watchMessages, () => store.messages()))
    .openapi(sendMessage, async (context) => {
      await store.send(context.req.valid('json').text);
      return context.body(null, 204);
    });
}
