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

interface Message {
  content?: Record<string, { schema: Schema }>;
}

interface Operation {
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

/** Swift 타입이에요. `name`에는 `?`를 붙이지 않아요. */
interface Type {
  name: string;
  isNullable: boolean;
}

export interface Field {
  name: string;
  type: Type;
  isRequired: boolean;
}

export interface Struct {
  name: string;
  fields: Field[];
}

export interface Enum {
  name: string;
  values: string[];
}

export interface Request {
  id: string;
  tag: string;
  method: string;
  path: string;
  parameters: Field[];
  query: Field[];
  /** `name`이 없으면 이 요청에서만 쓰는 본문이에요. */
  body?: { name?: string; fields: Field[] };
  answer?: Type;
}

export interface Contract {
  structs: Struct[];
  enums: Enum[];
  requests: Request[];
}

/** 만든 코드가 쓰거나, 앱의 다른 코드에서 가려지면 컴파일되지 않는 이름이에요. */
const TAKEN = new Set(
  'ApiAction ApiClient ApiError ApiLoad ApiProblem ApiRequest Bool Data Date Double Error Int Observation ProblemText Self String Task Text URL View'.split(
    ' ',
  ),
);

/** 옮기지 못한다고 이미 알린 자리예요. */
const UNKNOWN: Type = { name: 'Never', isNullable: false };

const refOf = (schema: Schema): string | undefined => schema.$ref?.split('/').at(-1);
const typesOf = (schema: Schema): string[] => [schema.type ?? []].flat();

/** OpenAPI에서 Swift로 옮길 요청과 스키마를 읽어요. 옮기지 못하는 곳은 서버를 고칠 방법과 함께 `problems`에 남겨요. */
export class ContractReader {
  readonly problems: string[] = [];

  constructor(private readonly document: OpenApi) {}

  read(): Contract {
    const contract: Contract = { structs: [], enums: [], requests: [] };
    for (const [name, schema] of Object.entries(this.document.components.schemas)) {
      this.readSchema(name, schema, contract);
    }
    this.refuseEndless(contract.structs);
    for (const [path, operations] of Object.entries(this.document.paths)) {
      for (const [method, operation] of Object.entries(operations)) {
        contract.requests.push(this.request(method.toUpperCase(), path, operation, contract.structs));
      }
    }
    const ids = contract.requests.map(({ id }) => id);
    for (const id of new Set(ids.filter((id, index) => ids.indexOf(id) !== index))) {
      this.refuse(id, 'operationId가 같은 요청이 둘 이상이에요. 요청마다 다르게 적어요');
    }
    return contract;
  }

  private refuse(at: string, problem: string): void {
    this.problems.push(`${at}: ${problem}`);
  }

  private readSchema(name: string, schema: Schema, contract: Contract): void {
    const types = typesOf(schema);
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
      this.refuse(name, "스키마 이름은 영문 대문자로 시작해요. .openapi('Note')처럼 바꿔요");
    } else if (TAKEN.has(name)) {
      this.refuse(name, `Swift에서 이미 쓰는 이름이에요. .openapi('My${name}')처럼 바꿔요`);
    }
    if (schema.allOf) {
      this.refuseJoined(name);
    } else if (types[0] === 'object') {
      contract.structs.push({ name, fields: this.fields(name, schema) });
    } else if (types[0] === 'string' && schema.enum) {
      contract.enums.push({ name, values: schema.enum });
      for (const value of schema.enum) {
        if (/[\p{L}\p{N}]/u.test(value) && !/^\$|[`\\\p{Cc}]/u.test(value)) continue;
        this.refuse(
          name,
          `enum의 값 '${value}'는 Swift 이름이 되지 못해요. 'high-priority'처럼 글자로 적어요`,
        );
      }
    } else {
      if (this.type(name, schema) !== UNKNOWN) {
        this.refuse(name, `객체와 글자 enum에만 이름을 붙여요. .openapi('${name}')를 지워요`);
      }
      return;
    }
    // zod-openapi는 스키마를 처음 쓰는 자리의 .nullable()을 그 자리가 아니라 스키마에 적어요.
    if (types.includes('null')) {
      const instead = `${name}.nullable()을 모두 z.union([${name}, z.null()])로 바꿔요`;
      this.refuse(name, `어느 칸이 null이 될 수 있는지 문서에 남지 않아요. ${instead}`);
    }
  }

  private refuseJoined(at: string): void {
    this.refuse(at, '.extend()와 .and()는 옮기지 못해요. z.object({ ...Note.shape, … })로 칸을 한데 적어요');
  }

  private refuseOpen(at: string): void {
    const instead = 'z.looseObject는 z.object로, z.record는 이름 붙인 객체의 z.array로 바꿔요';
    this.refuse(at, `칸의 이름을 미리 알 수 없어요. ${instead}`);
  }

  private refuseEndless(structs: Struct[]): void {
    const fields = new Map(structs.map((struct) => [struct.name, struct.fields]));
    for (const { name } of structs) {
      const held = new Set<string>();
      const hold = (types: string[]): void => {
        for (const type of types.filter((type) => !held.has(type))) {
          held.add(type);
          hold((fields.get(type) ?? []).map((field) => field.type.name));
        }
      };
      hold(fields.get(name)!.map((field) => field.type.name));
      if (held.has(name)) {
        this.refuse(name, '자신을 배열 없이 담아서 끝나지 않아요. 객체 대신 parentId처럼 id를 담아요');
      }
    }
  }

  private fields(at: string, schema: Schema): Field[] {
    if (schema.additionalProperties) this.refuseOpen(at);
    return Object.entries(schema.properties ?? {}).map(([name, property]) => {
      this.checkName(`${at}.${name}`, name);
      return {
        name,
        type: this.type(`${at}.${name}`, property),
        isRequired: schema.required?.includes(name) ?? false,
      };
    });
  }

  private checkName(at: string, name: string): void {
    if (!/^(?!(self|inout)$)[A-Za-z]\w*$/.test(name)) {
      this.refuse(at, "Swift 이름이 되지 못해요. 'createdAt'처럼 영문으로 적어요");
    }
  }

  private type(at: string, schema: Schema): Type {
    // 이름 붙인 스키마에 .nullable()이나 설명을 더하면 allOf에 참조와 더한 것이 나란히 와요.
    if (schema.allOf) {
      const [first, ...added] = schema.allOf;
      const name = refOf(first);
      if (name && added.every((part) => !part.$ref && !part.properties)) {
        return { name, isNullable: added.some((part) => typesOf(part).includes('null')) };
      }
      this.refuseJoined(at);
      return UNKNOWN;
    }
    const choices = schema.anyOf ?? schema.oneOf;
    if (choices) {
      const [choice, ...others] = choices.filter(({ type }) => type !== 'null');
      if (!others.length) return { ...this.type(at, choice), isNullable: true };
      const instead = '객체 하나에 종류는 z.enum으로, 종류마다 다른 칸은 .optional()로 적어요';
      this.refuse(at, `모양이 여럿인 값은 옮기지 못해요. ${instead}`);
      return UNKNOWN;
    }
    const ref = refOf(schema);
    if (ref) return { name: ref, isNullable: false };

    const types = typesOf(schema);
    const isNullable = types.includes('null');
    if (schema.enum) {
      this.refuse(at, "이름 붙인 글자 enum만 옮겨요. z.enum(['…']).openapi('Kind')처럼 적어요");
      return UNKNOWN;
    }
    switch (types.find((type) => type !== 'null')) {
      case 'string':
        return { name: schema.format === 'date-time' ? 'Date' : 'String', isNullable };
      case 'integer':
        return { name: 'Int', isNullable };
      case 'number':
        return { name: 'Double', isNullable };
      case 'boolean':
        return { name: 'Bool', isNullable };
      case 'object':
        if (schema.additionalProperties) this.refuseOpen(at);
        else this.refuse(at, "이름 없는 객체예요. z.object({ … }).openapi('Note')처럼 이름을 붙여요");
        return UNKNOWN;
      case 'array':
        if (schema.items) {
          const item = this.type(`${at}[]`, schema.items);
          return { name: `[${item.name}${item.isNullable ? '?' : ''}]`, isNullable };
        }
    }
    this.refuse(at, '모양을 알 수 없어요. z.any(), z.unknown(), z.tuple() 대신 z.object나 z.array로 적어요');
    return UNKNOWN;
  }

  private request(method: string, path: string, operation: Operation, structs: Struct[]): Request {
    const at = `${method} ${path}`;
    const { operationId: id = '', tags: [tag = '', ...otherTags] = [] } = operation;
    if (!/^[a-z][A-Za-z0-9]*$/.test(id)) {
      this.refuse(
        at,
        "operationId를 'addNote'처럼 소문자로 시작하는 영문으로 적어요. Swift 함수의 이름이 돼요",
      );
    }
    if (!/^[A-Z][A-Za-z0-9]*$/.test(tag) || otherTags.length) {
      this.refuse(at, "tags를 ['Notes']처럼 대문자로 시작하는 영문 하나로 적어요. NotesApi로 묶여요");
    }
    const parameters = this.parameters(at, 'path', operation, structs);
    const query = this.parameters(at, 'query', operation, structs);
    for (const { name, in: place } of operation.parameters ?? []) {
      if (place === 'path' || place === 'query') continue;
      const instead = '모든 요청에 보낼 것이면 앱의 URLSession 설정에 넣어요';
      this.refuse(`${at} ${place} ${name}`, `경로, 쿼리, 본문만 받아요. ${instead}`);
    }
    const inPath = path.split('/').flatMap((segment) => /^\{(\w+)\}$/.exec(segment)?.[1] ?? []);
    if (path.includes(':') || inPath.toSorted().join() !== names(parameters).toSorted().join()) {
      this.refuse(at, "경로는 '/notes/{id}'처럼 적고, 중괄호 안의 이름을 request.params의 칸과 같게 해요");
    }
    const body = operation.requestBody && this.body(at, method, operation.requestBody, structs);
    const all = names([...parameters, ...query, ...(body?.fields ?? [])]);
    for (const name of new Set(all.filter((name, index) => all.indexOf(name) !== index))) {
      const why = '경로, 쿼리, 본문의 칸이 한 함수의 매개변수가 돼요';
      this.refuse(`${at} ${name}`, `이름이 같은 칸이 둘 이상이에요. ${why}. 하나의 이름을 바꿔요`);
    }
    return { id, tag, method, path, parameters, query, body, answer: this.answer(at, operation) };
  }

  private parameters(at: string, place: string, operation: Operation, structs: Struct[]): Field[] {
    const found = (operation.parameters ?? []).filter((parameter) => parameter.in === place);
    return found.map(({ name, required, schema }) => {
      const here = `${at} ${place} ${name}`;
      this.checkName(here, name);
      const type = this.type(here, schema);
      if (type.name.startsWith('[') || structs.some((struct) => struct.name === type.name)) {
        this.refuse(here, '경로와 쿼리에는 배열과 객체를 넣지 못해요. POST로 바꾸고 본문으로 받아요');
      }
      // z.coerce.boolean()은 null도 받는다고 적혀요.
      if (type.name === 'Bool' && type.isNullable) {
        const instead = "z.stringbool().openapi({ type: 'boolean' })으로 적어요";
        this.refuse(here, `z.coerce.boolean()은 'false'도 참으로 읽어요. ${instead}`);
      }
      // z.coerce를 쓴 칸은 경로에서도 required가 false예요.
      const isRequired = place === 'path' || (required ?? false);
      return { name, type: { name: type.name, isNullable: false }, isRequired };
    });
  }

  private body(at: string, method: string, { content }: Message, structs: Struct[]): Request['body'] {
    if (method === 'GET') {
      this.refuse(at, 'GET은 본문을 보내지 못해요. request.query로 옮기거나 method를 바꿔요');
    }
    const here = `${at} 본문`;
    const schema = content?.['application/json']?.schema;
    const name = schema && typesOf(schema)[0] !== 'object' ? this.type(here, schema).name : undefined;
    if (name === UNKNOWN.name) return undefined;
    const named = structs.find((struct) => struct.name === name);
    const fields = name ? named?.fields : schema && this.fields(here, schema);
    if (!fields) {
      this.refuse(here, 'application/json으로 z.object({ … })를 받아요. 배열은 그 객체의 칸에 담아요');
      return undefined;
    }
    for (const { name, type, isRequired } of fields) {
      if (isRequired || !type.isNullable) continue;
      const why = 'nil이 지우라는 말인지 그대로 두라는 말인지 가르지 못해요';
      this.refuse(`${here}.${name}`, `${why}. .nullable()과 .optional() 가운데 하나만 붙여요`);
    }
    return { name, fields };
  }

  private answer(at: string, { responses }: Operation): Type | undefined {
    const successes = Object.entries(responses).filter(([status]) => status.startsWith('2'));
    if (successes.length !== 1) {
      this.refuse(at, 'responses에 성공(2xx)을 하나만 적어요');
      return undefined;
    }
    const [[status, { content }]] = successes;
    if (status === '204' || !content) return undefined;
    const json = content['application/json'];
    if (json) return this.type(`${at} 응답`, json.schema);
    this.refuse(`${at} 응답`, 'application/json만 읽어요. json(…)으로 적고 context.json으로 답해요');
    return undefined;
  }
}

const names = (fields: Field[]): string[] => fields.map(({ name }) => name);
