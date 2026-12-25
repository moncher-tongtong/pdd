/** zod-openapi가 적는 JSON Schema 가운데 여기서 보는 칸이에요. */
export interface Schema {
  $ref?: string;
  type?: string | string[];
  format?: string;
  enum?: string[];
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  allOf?: Schema[];
  anyOf?: Schema[];
  oneOf?: Schema[];
}

export interface Message {
  content?: Record<string, { schema: Schema }>;
}

export interface Operation {
  operationId?: string;
  tags?: string[];
  parameters?: { name: string; in: string; required?: boolean; schema: Schema }[];
  requestBody?: Message;
  responses: Record<string, Message>;
}

export interface OpenApi {
  openapi?: string;
  components: { schemas: Record<string, Schema> };
  paths: Record<string, Record<string, Operation>>;
}

/** 종류가 하나인 스키마예요. `name`은 규격에 적힌 이름이에요. */
type Shape = Omit<Schema, 'type'> & { type?: string; name?: string };

/** 앱이 보내는 것과 앱이 읽는 것이에요. */
type Side = 'sent' | 'read';

const MISSING: Record<Side, string> = {
  sent: '예전 버전의 앱은 이 필드를 보내지 않아요. 없어도 되게 해 주세요',
  read: '예전 버전의 앱은 이 필드가 있어야 읽어요. 그대로 남겨 주세요',
};

const strange = (side: Side, shape: Shape): string =>
  ({
    sent: `예전 버전의 앱이 보내는 ${labelOf(shape)} 값을 새 서버가 거부해요`,
    read: `예전 버전의 앱이 읽지 못하는 ${labelOf(shape)} 값이 올 수 있어요`,
  })[side];

/** 이미 나간 앱이 `before`대로 부르면 `after`인 서버에서 깨지는 곳이에요. 길이처럼 모양이 아닌 조건은 보지 않아요. */
export function brokenCalls(before: OpenApi, after: OpenApi): string[] {
  const comparison = new Comparison(before, after);
  const problems = Object.entries(before.paths).flatMap(([path, operations]) =>
    Object.entries(operations).flatMap(([method, was]) => {
      const at = `${method.toUpperCase()} ${path}`;
      const now = after.paths[path]?.[method];
      return now ? comparison.operation(at, was, now) : [`${at}: 예전 버전의 앱이 쓰는 API가 없어졌어요`];
    }),
  );
  return [...new Set(problems)];
}

class Comparison {
  /** 이미 본 이름 붙은 스키마예요. 자신을 담는 스키마에서도 끝나요. */
  private readonly seen = new Set<string>();

  constructor(
    private readonly before: OpenApi,
    private readonly after: OpenApi,
  ) {}

  operation(at: string, was: Operation, now: Operation): string[] {
    const problems = (now.parameters ?? []).flatMap(({ name, in: place, required, schema }) => {
      const here = `${at}의 ${name}`;
      const sent = was.parameters?.find((parameter) => parameter.name === name && parameter.in === place);
      if (required && !sent?.required) return [`${here}: ${MISSING.sent}`];
      return sent ? this.fits('sent', here, sent.schema, schema) : [];
    });
    const [sent, taken] = [was.requestBody, now.requestBody].map(jsonOf);
    if (taken) problems.push(...this.fits('sent', `${at} 본문`, sent ?? { type: 'object' }, taken));
    const [wasAnswer, nowAnswer] = [was, now].map(
      ({ responses }) => Object.entries(responses).find(([status]) => status.startsWith('2'))?.[1],
    );
    const [read, answered] = [wasAnswer, nowAnswer].map(jsonOf);
    if (read && isLive(wasAnswer) !== isLive(nowAnswer))
      return [
        ...problems,
        `${at} 응답: 일반 응답과 스트리밍 응답을 서로 바꾸면 예전 버전의 앱이 읽지 못해요`,
      ];
    if (read) problems.push(...this.fits('read', `${at} 응답`, answered ?? { type: 'null' }, read));
    return problems;
  }

  /** `value`에 맞는 값을 `into`가 모두 읽을 수 있는지 봐요. */
  private fits(side: Side, at: string, value: Schema, into: Schema): string[] {
    const [from, to] = side === 'sent' ? [this.before, this.after] : [this.after, this.before];
    const wanted = shapesIn(to, into);
    return shapesIn(from, value).flatMap((shape) => {
      const tried = wanted
        .filter(({ type }) => !type || type === shape.type || (type === 'number' && shape.type === 'integer'))
        .map((want) => this.shapeFits(side, at, shape, want));
      if (tried.some((problems) => !problems.length)) return [];
      return tried[0] ?? [`${at}: ${strange(side, shape)}`];
    });
  }

  private shapeFits(side: Side, at: string, shape: Shape, want: Shape): string[] {
    if (shape.name && want.name) {
      const pair = `${side} ${shape.name} ${want.name}`;
      if (this.seen.has(pair)) return [];
      this.seen.add(pair);
    }
    const unknown = shape.enum?.filter((value) => !want.enum?.includes(value));
    if (want.enum && (!unknown || unknown.length))
      return [`${at}: ${strange(side, { ...shape, enum: unknown })}`];
    if (want.format === 'date-time' && shape.format !== 'date-time')
      return [`${at}: ${strange(side, shape)}`];
    if (want.items && shape.items) return this.fits(side, `${at}[]`, shape.items, want.items);
    const missing = (want.required ?? [])
      .filter((name) => !shape.required?.includes(name))
      .map((name) => `${at}.${name}: ${MISSING[side]}`);
    const changed = Object.entries(want.properties ?? {}).flatMap(([name, property]) => {
      const given = shape.properties?.[name];
      return given ? this.fits(side, `${at}.${name}`, given, property) : [];
    });
    return [...missing, ...changed];
  }
}

/** 이름 붙은 스키마를 찾아 종류가 하나인 모양으로 나눠요. */
function shapesIn(document: OpenApi, schema: Schema): Shape[] {
  const { $ref, allOf, anyOf, oneOf, ...rest } = schema;
  if ($ref) {
    const name = $ref.split('/').at(-1)!;
    return shapesIn(document, document.components.schemas[name]).map((shape) => ({ name, ...shape }));
  }
  if (allOf) {
    // `.nullable()`은 앞의 스키마에 종류를, `.extend()`는 칸을 더해요.
    const [first, ...added] = allOf.map((part) => shapesIn(document, part));
    return added.reduce(
      (shapes, more) =>
        more.flatMap((part) => {
          const joined = shapes.filter(({ type }) => !type || !part.type || type === part.type);
          return joined.length ? joined.map((shape) => merged(shape, part)) : [part];
        }),
      first,
    );
  }
  const choices = anyOf ?? oneOf;
  if (choices) return choices.flatMap((choice) => shapesIn(document, choice));
  const types = [rest.type ?? []].flat();
  if (!types.length) return [{ ...rest, type: undefined }];
  return types.map((type) => (type === 'null' ? { type } : { ...rest, type }));
}

const merged = (shape: Shape, part: Shape): Shape => ({
  ...shape,
  ...part,
  // 칸을 더했으면 그 이름의 스키마와 다른 것이에요.
  name: part.properties ? undefined : shape.name,
  properties: { ...shape.properties, ...part.properties },
  required: [...(shape.required ?? []), ...(part.required ?? [])],
});

const jsonOf = ({ content }: Message = {}): Schema | undefined =>
  (content?.['application/json'] ?? content?.['text/event-stream'])?.schema;

/** 이어진 동안 바뀔 때마다 보내는 답이에요. */
const isLive = (message?: Message): boolean => 'text/event-stream' in (message?.content ?? {});

const LABELS: Record<string, string> = {
  string: '문자열',
  integer: '정수',
  number: '숫자',
  boolean: 'true나 false',
  array: '배열',
  object: '객체',
  null: 'null',
};

const labelOf = ({ type, format, enum: values }: Shape): string => {
  if (values) return values.map((value) => `'${value}'`).join(', ');
  return format === 'date-time' ? '날짜와 시각' : (LABELS[type!] ?? type ?? '타입이 정해지지 않은');
};
