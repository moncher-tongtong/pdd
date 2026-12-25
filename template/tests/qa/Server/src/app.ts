import type { OpenAPIHono } from '@hono/zod-openapi';
import { HTTPException } from 'hono/http-exception';
import type { Core } from './core/core.ts';
import { Refusal } from './core/refusal.ts';
import { routes } from './core/routes.ts';
import { chatRoutes } from './features/chat/chat.routes.ts';
import { helloRoutes } from './features/hello/hello.routes.ts';

const features: ((core: Core) => OpenAPIHono)[] = [helloRoutes, chatRoutes];

export function createApp(core: Core): OpenAPIHono {
  const app = routes();
  for (const feature of features) app.route('/', feature(core));
  app.notFound((context) => context.json({ message: '없는 주소예요.' }, 404));
  app.onError((error, context) => {
    if (error instanceof Refusal) return context.json({ message: error.message }, error.status);
    if (error instanceof HTTPException)
      return context.json(
        { message: '요청을 읽지 못했어요. 본문은 JSON이어야 해요.' },
        error.status,
      );
    console.error(error);
    return context.json({ message: '서버에 문제가 생겼어요. 잠시 뒤에 다시 해요.' }, 500);
  });
  return app;
}
