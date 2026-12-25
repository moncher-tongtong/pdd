import { OpenAPIHono, z } from '@hono/zod-openapi';
import { Refusal } from './refusal.ts';

z.config(z.locales.ko());

/** 기능의 요청을 받는 자리예요. 규격에 맞지 않는 요청은 핸들러에 닿기 전에 거절해요. */
export const routes = (): OpenAPIHono =>
  new OpenAPIHono({
    defaultHook: (result) => {
      if (result.success) return;
      throw new Refusal(400, result.error.issues.map(({ message }) => message).join('\n'));
    },
  });

export const json = <Schema extends z.ZodType>(
  schema: Schema,
  description: string,
): {
  content: { 'application/json': { schema: Schema } };
  description: string;
} => ({
  content: { 'application/json': { schema } },
  description,
});

/** 한 번 답하고 끝나지 않고 바뀔 때마다 이어서 보내는 답이에요. `live`로 답해요. */
export const liveJson = <Schema extends z.ZodType>(
  schema: Schema,
  description: string,
): {
  content: { 'text/event-stream': { schema: Schema } };
  description: string;
} => ({
  content: { 'text/event-stream': { schema } },
  description,
});
