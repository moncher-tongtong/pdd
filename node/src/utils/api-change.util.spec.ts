import { brokenCalls } from './api-change.util.js';
import type { OpenApi, Operation, Schema } from './api-change.util.js';

const TEXT = { type: 'string' };
const COUNT = { type: 'integer' };
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
const object = (required: Record<string, Schema>, optional: Record<string, Schema> = {}): Schema => ({
  type: 'object',
  properties: { ...required, ...optional },
  required: Object.keys(required),
});
const json = (schema: Schema): object => ({ content: { 'application/json': { schema } } });

const server = (operation: object, schemas: Record<string, Schema> = {}): OpenApi => ({
  components: { schemas },
  paths: { '/notes': { post: { responses: { 200: {} }, ...operation } as Operation } },
});
const sending = (was: Schema, now: Schema): string[] =>
  brokenCalls(server({ requestBody: json(was) }), server({ requestBody: json(now) }));
const reading = (was: Schema, now: Schema): string[] =>
  brokenCalls(server({ responses: { 200: json(was) } }), server({ responses: { 200: json(now) } }));

describe('이미 나간 앱에서 깨지는 곳', () => {
  it('요청을 없애면 알리고 더하는 것은 괜찮아요', () => {
    const empty = { components: { schemas: {} }, paths: {} };
    expect(brokenCalls(server({}), empty)).toEqual(['POST /notes: 예전 버전의 앱이 쓰는 API가 없어졌어요']);
    expect(brokenCalls(empty, server({}))).toEqual([]);
  });

  it('보내는 것에는 없어도 되는 칸만 더할 수 있어요', () => {
    const was = object({ text: TEXT });
    expect(sending(was, object({ text: TEXT }, { color: TEXT }))).toEqual([]);
    expect(sending(was, object({}))).toEqual([]);
    expect(sending(was, object({ text: TEXT, color: TEXT }))).toEqual([
      'POST /notes 본문.color: 예전 버전의 앱은 이 필드를 보내지 않아요. 없어도 되게 해 주세요',
    ]);
    expect(sending(was, object({ text: COUNT }))).toEqual([
      'POST /notes 본문.text: 예전 버전의 앱이 보내는 문자열 값을 새 서버가 거부해요',
    ]);
    expect(brokenCalls(server({}), server({ requestBody: json(was) }))).toHaveLength(1);
  });

  it('쿼리에 꼭 있어야 하는 칸을 더하면 알려요', () => {
    const query = (required: boolean): OpenApi =>
      server({ parameters: [{ name: 'page', in: 'query', required, schema: TEXT }] });
    expect(brokenCalls(server({}), query(false))).toEqual([]);
    expect(brokenCalls(query(true), query(false))).toEqual([]);
    expect(brokenCalls(query(false), query(true))).toHaveLength(1);
  });

  it('이어서 보내는 답도 한 번 답하는 것처럼 보고, 둘을 바꾸면 알려요', () => {
    const live = (schema: Schema): OpenApi =>
      server({ responses: { 200: { content: { 'text/event-stream': { schema } } } } });
    const once = server({ responses: { 200: json(object({ id: TEXT })) } });
    expect(brokenCalls(live(object({ id: TEXT })), live(object({ id: TEXT, color: TEXT })))).toEqual([]);
    expect(brokenCalls(live(object({ id: TEXT })), live(object({})))).toHaveLength(1);
    expect(brokenCalls(once, live(object({ id: TEXT })))).toEqual([
      'POST /notes 응답: 일반 응답과 스트리밍 응답을 서로 바꾸면 예전 버전의 앱이 읽지 못해요',
    ]);
  });

  it('받는 것에는 칸을 더할 수 있지만, 있던 칸을 빼거나 비울 수 없어요', () => {
    const was = object({ id: TEXT });
    expect(reading(was, object({ id: TEXT, color: TEXT }))).toEqual([]);
    const missing = ['POST /notes 응답.id: 예전 버전의 앱은 이 필드가 있어야 읽어요. 그대로 남겨 주세요'];
    expect(reading(was, object({}))).toEqual(missing);
    expect(reading(was, object({}, { id: TEXT }))).toEqual(missing);
    expect(reading(was, object({ id: { type: ['string', 'null'] } }))).toEqual([
      'POST /notes 응답.id: 예전 버전의 앱이 읽지 못하는 null 값이 올 수 있어요',
    ]);
    expect(reading(object({}, { id: TEXT }), object({}))).toEqual([]);
    expect(brokenCalls(server({ responses: { 200: json(was) } }), server({}))).toHaveLength(1);
  });

  it('앱이 모르는 값은 보내지 않고, 앱이 보내던 값은 계속 받아야 해요', () => {
    const two = { type: 'string', enum: ['low', 'high'] };
    const three = { type: 'string', enum: ['low', 'high', 'urgent'] };
    expect(sending(two, three)).toEqual([]);
    expect(reading(three, two)).toEqual([]);
    expect(reading(two, three)).toEqual([
      "POST /notes 응답: 예전 버전의 앱이 읽지 못하는 'urgent' 값이 올 수 있어요",
    ]);
    expect(sending(three, two)).toEqual([
      "POST /notes 본문: 예전 버전의 앱이 보내는 'urgent' 값을 새 서버가 거부해요",
    ]);
    expect(sending(TEXT, two)).toHaveLength(1);
  });

  it('정수는 숫자로 읽지만 글자는 시각으로 읽지 못해요', () => {
    const time = { type: 'string', format: 'date-time' };
    expect(reading({ type: 'number' }, COUNT)).toEqual([]);
    expect(reading(COUNT, { type: 'number' })).toHaveLength(1);
    expect(reading(TEXT, time)).toEqual([]);
    expect(reading({ type: 'array', items: time }, { type: 'array', items: TEXT })).toEqual([
      'POST /notes 응답[]: 예전 버전의 앱이 읽지 못하는 문자열 값이 올 수 있어요',
    ]);
  });

  it('이름 붙은 스키마도 따라가고, 자신을 담는 스키마에서도 끝나요', () => {
    const note = (extra: Record<string, Schema>): Record<string, Schema> => ({
      Note: object({ parent: { anyOf: [ref('Note'), { type: 'null' }] }, ...extra }),
    });
    const listing = (extra: Record<string, Schema>): OpenApi =>
      server({ responses: { 200: json({ type: 'array', items: ref('Note') }) } }, note(extra));
    expect(brokenCalls(listing({ id: TEXT }), listing({ id: TEXT, color: TEXT }))).toEqual([]);
    expect(brokenCalls(listing({ id: TEXT }), listing({}))).toEqual([
      'POST /notes 응답[].id: 예전 버전의 앱은 이 필드가 있어야 읽어요. 그대로 남겨 주세요',
    ]);
  });

  it('`.nullable()`과 `.extend()`가 남기는 allOf를 하나로 읽어요', () => {
    const schemas = { Author: object({ id: TEXT }) };
    const answering = (schema: Schema): OpenApi => server({ responses: { 200: json(schema) } }, schemas);
    const nullable = answering({ allOf: [ref('Author'), { type: ['object', 'null'] }] });
    expect(brokenCalls(nullable, answering(ref('Author')))).toEqual([]);
    expect(brokenCalls(answering(ref('Author')), nullable)).toEqual([
      'POST /notes 응답: 예전 버전의 앱이 읽지 못하는 null 값이 올 수 있어요',
    ]);
    const extended = answering({ allOf: [ref('Author'), object({ name: TEXT })] });
    expect(brokenCalls(answering(ref('Author')), extended)).toEqual([]);
    expect(brokenCalls(extended, answering(ref('Author')))).toHaveLength(1);
  });
});
