import { execFile, execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { promisify } from 'node:util';
import { client } from './client.js';

// 아래 JSON은 @hono/zod-openapi 1.6.5가 옆에 적은 zod로 내놓는 모양이에요.
const STRING = { type: 'string' };
const NULL_STRING = { type: ['string', 'null'] };
const DATE = { type: 'string', format: 'date-time' };
const NULL_DATE = { type: ['string', 'null'], format: 'date-time' };
const ref = (name: string): object => ({ $ref: `#/components/schemas/${name}` });
/** 앞에서 이미 쓴 `Author`의 `Author.nullable()`이에요. 처음 쓰는 자리면 `Author`의 type에 null이 적혀요. */
const nullable = (name: string): object => ({ allOf: [ref(name), { type: ['object', 'null'] }] });
const object = (required: object, optional: object = {}): object => ({
  type: 'object',
  properties: { ...required, ...optional },
  required: Object.keys(required),
});
const json = (schema: object): object => ({ description: '', content: { 'application/json': { schema } } });
const events = (schema: object): object => ({
  description: '',
  content: { 'text/event-stream': { schema } },
});
const NOTHING = { responses: { 204: { description: '' } } };

const operation = (operationId: string, rest: object): object => ({
  operationId,
  tags: ['Notes'],
  ...NOTHING,
  ...rest,
});
const parameter = (place: string, name: string, schema: object, required = false): object => ({
  in: place,
  name,
  required,
  schema,
});
const ID = parameter('path', 'id', STRING, true);

const openapi = (schemas: object, paths: object = {}): object => ({
  openapi: '3.1.0',
  info: { title: 'server', version: '1' },
  components: { schemas, parameters: {} },
  paths,
});

const NOTES = openapi(
  {
    // Foundation을 들여오면 Objective-C의 Category도 함께 보여요.
    Category: { type: 'string', enum: ['work', 'in-progress', '완료'] },
    Author: object({ id: STRING, name: STRING }),
    Note: object(
      {
        id: STRING,
        kind: ref('Category'),
        author: ref('Author'),
        editor: nullable('Author'),
        createdAt: DATE,
        dueAt: NULL_DATE,
        in: { type: 'integer' },
        scores: { type: 'array', items: { type: ['number', 'null'] } },
      },
      { memo: STRING, replies: { type: 'array', items: ref('Note') } },
    ),
  },
  {
    '/notes': {
      get: operation('listNotes', {
        parameters: [
          parameter('query', 'q', STRING, true),
          parameter('query', 'kind', ref('Category')),
          parameter('query', 'since', DATE),
          parameter('query', 'limit', { type: ['integer', 'null'] }),
          parameter('query', 'isPinned', { type: 'boolean' }),
        ],
        responses: { 200: json({ type: 'array', items: ref('Note') }) },
      }),
      post: operation('addNote', {
        requestBody: json(object({ client: STRING, dueAt: NULL_DATE }, { default: STRING })),
        responses: { 201: json(ref('Note')), 400: json(object({ message: STRING })) },
      }),
      put: operation('saveNote', {
        requestBody: json(ref('Note')),
        responses: { 200: json(ref('Note')) },
      }),
    },
    '/notes/{id}': {
      get: operation('readNote', { parameters: [ID], responses: { 200: json(ref('Note')) } }),
      delete: operation('removeNote', { parameters: [ID] }),
    },
    '/notes/{id}/readers': {
      get: operation('watchReaders', {
        parameters: [ID],
        responses: { 200: events({ type: 'array', items: ref('Author') }) },
      }),
    },
    '/notes/{id}/editors/{index}': {
      get: operation('import', {
        // z.coerce.number().int()
        parameters: [ID, parameter('path', 'index', { type: ['integer', 'null'] })],
        // z.union([Author, z.null()])
        responses: { 200: json({ anyOf: [ref('Author'), { type: 'null' }] }) },
      }),
    },
    '/people': { get: operation('listPeople', { tags: ['People'] }) },
  },
);

function openapiFile(document: unknown): string {
  const path = join(mkdtempSync(join(tmpdir(), 'pdd-')), 'openapi.json');
  writeFileSync(path, typeof document === 'string' ? document : JSON.stringify(document));
  return path;
}

const swiftIn = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.swift'))
    .sort();

describe('client', () => {
  let said: string[];

  beforeEach(() => {
    said = [];
    vi.spyOn(console, 'log').mockImplementation((line: string) => void said.push(line));
    vi.spyOn(console, 'error').mockImplementation((line: string) => void said.push(line));
  });

  afterEach(() => vi.restoreAllMocks());

  it('태그마다 API와 테스트용 가짜를 만들고, 없어진 태그의 파일은 지워요', async () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    expect(await client([openapiFile(NOTES), into])).toBe(0);
    expect(swiftIn(into)).toEqual([
      'Sources/ApiAction.swift',
      'Sources/ApiClient.swift',
      'Sources/ApiLive.swift',
      'Sources/ApiLoad.swift',
      'Sources/ApiProblem.swift',
      'Sources/NotesApi.swift',
      'Sources/PeopleApi.swift',
      'Sources/ProblemText.swift',
      'Sources/Schemas.swift',
      'Testing/ApiTesting.swift',
      'Testing/FakeNotesApi.swift',
      'Testing/FakePeopleApi.swift',
    ]);
    expect(await client([openapiFile(openapi({})), into])).toBe(0);
    expect(swiftIn(into)).toEqual([
      'Sources/ApiAction.swift',
      'Sources/ApiClient.swift',
      'Sources/ApiLive.swift',
      'Sources/ApiLoad.swift',
      'Sources/ApiProblem.swift',
      'Sources/ProblemText.swift',
      'Sources/Schemas.swift',
      'Testing/ApiTesting.swift',
    ]);
  });

  it('내용이 같은 파일은 다시 적지 않아요', async () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    await client([openapiFile(NOTES), into]);
    const past = new Date('2020-01-01T00:00:00Z');
    for (const path of swiftIn(into)) utimesSync(join(into, path), past, past);
    await client([openapiFile(NOTES), into]);
    expect(swiftIn(into).filter((path) => statSync(join(into, path)).mtime > past)).toEqual([]);
  });

  it('직접 적은 Swift 파일이 있으면 덮어쓰거나 지우지 않고 멈춰요', async () => {
    const into = mkdtempSync(join(tmpdir(), 'pdd-'));
    mkdirSync(join(into, 'Sources'));
    writeFileSync(join(into, 'Sources/ShopApp.swift'), 'struct ShopApp {}\n');
    expect(await client([openapiFile(NOTES), into])).toBe(1);
    expect(said.at(-1)).toContain('Sources/ShopApp.swift');
    expect(swiftIn(into)).toEqual(['Sources/ShopApp.swift']);
  });

  it.each([
    ['비어 있는 파일', '', 'JSON으로 읽지 못했어요'],
    ['OpenAPI 3.0', { ...NOTES, openapi: '3.0.0' }, 'getOpenAPI31Document'],
  ])('읽을 수 없는 문서는 까닭을 알려요: %s', async (_, document, hint) => {
    expect(await client([openapiFile(document), mkdtempSync(join(tmpdir(), 'pdd-'))])).toBe(1);
    expect(said.join('\n')).toContain(hint);
  });

  const field = (schema: object): object => openapi({ Author: object({}), Note: object({ field: schema }) });
  const asked = (rest: object, path = '/notes', method = 'post'): object =>
    openapi(
      { Author: object({ id: STRING }), Kind: { type: 'string', enum: ['a'] } },
      { [path]: { [method]: operation('addNote', rest) } },
    );
  const queried = (schema: object): object => asked({ parameters: [parameter('query', 'field', schema)] });

  it.each([
    ['z.object 안의 z.object', field(object({})), 'Note.field', 'z.object({ … }).openapi('],
    ['z.object 안의 z.enum', field({ ...STRING, enum: ['a'] }), 'Note.field', "z.enum(['…']).openapi("],
    [
      'z.array(z.object)',
      field({ type: 'array', items: object({}) }),
      'Note.field[]',
      'z.object({ … }).openapi(',
    ],
    ['z.union', field({ anyOf: [STRING, { type: 'integer' }] }), 'Note.field', '.optional()'],
    ['z.any', field({}), 'Note.field', 'z.any()'],
    ['z.tuple', field({ type: 'array', prefixItems: [STRING] }), 'Note.field', 'z.tuple()'],
    [
      'Swift 이름이 아닌 칸',
      openapi({ Note: object({ 'created-at': STRING }) }),
      'Note.created-at',
      'createdAt',
    ],
    [
      '.extend',
      openapi({ Author: object({}), Note: { allOf: [ref('Author'), object({})] } }),
      'Note',
      '.shape',
    ],
    ['z.record', field({ type: 'object', additionalProperties: STRING }), 'Note.field', 'z.array'],
    ['z.looseObject', openapi({ Note: { ...object({}), additionalProperties: {} } }), 'Note', 'z.object로'],
    [
      '이름 붙인 z.discriminatedUnion',
      openapi({ Author: object({}), Note: object({}), Found: { oneOf: [ref('Author'), ref('Note')] } }),
      'Found',
      '.optional()',
    ],
    [
      '이름 붙인 글자',
      openapi(
        { NoteId: STRING },
        {
          '/{id}': { get: operation('read', { parameters: [parameter('path', 'id', ref('NoteId'), true)] }) },
        },
      ),
      'NoteId',
      ".openapi('NoteId')를 지워요",
    ],
    [
      '이름 붙인 스키마를 처음 쓰는 자리의 .nullable',
      openapi({
        Note: object({ author: ref('Author') }),
        Author: { ...object({}), type: ['object', 'null'] },
      }),
      'Author',
      'z.union([Author, z.null()])',
    ],
    ['Swift에 있는 이름', openapi({ Task: object({}) }), 'Task', ".openapi('MyTask')"],
    ['소문자 이름', openapi({ note: object({}) }), 'note', ".openapi('Note')"],
    ['기호뿐인 enum', openapi({ Sign: { ...STRING, enum: ['+'] } }), 'Sign', "'+'"],
    ['자신을 담은 객체', openapi({ Note: object({ field: ref('Note') }) }), 'Note', 'parentId'],
    ['operationId 없음', asked({ operationId: undefined }), 'POST /notes', 'operationId'],
    ['tags 없음', asked({ tags: undefined }), 'POST /notes', "tags를 ['Notes']"],
    [
      'headers',
      asked({ parameters: [parameter('header', 'token', STRING)] }),
      'POST /notes header token',
      'URLSession',
    ],
    ['콜론으로 적은 경로', asked({ parameters: [ID] }, '/notes/:id'), 'POST /notes/:id', "'/notes/{id}'"],
    ['경로에 없는 params', asked({}, '/notes/{id}'), 'POST /notes/{id}', 'request.params'],
    [
      '글자와 섞인 중괄호',
      asked({ parameters: [ID] }, '/notes/{id}.md'),
      'POST /notes/{id}.md',
      "'/notes/{id}'",
    ],
    ['쿼리의 배열', queried({ type: 'array', items: STRING }), 'POST /notes query field', '본문'],
    ['쿼리의 객체', queried(ref('Author')), 'POST /notes query field', '본문'],
    ['z.coerce.boolean', queried({ type: ['boolean', 'null'] }), 'POST /notes query field', 'z.stringbool()'],
    ['GET의 본문', asked({ requestBody: json(object({})) }, '/notes', 'get'), 'GET /notes', 'request.query'],
    [
      '배열인 본문',
      asked({ requestBody: json({ type: 'array', items: STRING }) }),
      'POST /notes 본문',
      'z.object(',
    ],
    [
      '폼 본문',
      asked({ requestBody: { content: { 'multipart/form-data': {} } } }),
      'POST /notes 본문',
      'json',
    ],
    [
      '.extend한 본문',
      asked({ requestBody: json({ allOf: [ref('Author'), object({ field: STRING })] }) }),
      'POST /notes 본문',
      '.shape',
    ],
    [
      '이름 붙인 본문 안의 z.enum',
      openapi(
        { AddNote: object({ field: { ...STRING, enum: ['a'] } }) },
        { '/notes': { post: operation('addNote', { requestBody: json(ref('AddNote')) }) } },
      ),
      'AddNote.field',
      "z.enum(['…']).openapi(",
    ],
    [
      '본문의 nullish',
      asked({ requestBody: json(object({}, { field: NULL_STRING })) }),
      'POST /notes 본문.field',
      '.nullable()과 .optional() 가운데 하나만',
    ],
    [
      '경로와 본문의 이름이 같음',
      asked({ parameters: [ID], requestBody: json(ref('Author')) }, '/notes/{id}'),
      'POST /notes/{id} id',
      '이름을 바꿔요',
    ],
    ['성공이 둘', asked({ responses: { 200: {}, 204: {} } }), 'POST /notes', '하나만'],
    [
      'JSON이 아닌 응답',
      asked({ responses: { 200: { content: { 'text/plain': {} } } } }),
      'POST /notes 응답',
      'context.json',
    ],
    ['이름 없는 응답', asked({ responses: { 200: json(object({})) } }), 'POST /notes 응답', '.openapi('],
  ])('옮기지 못하는 모양은 자리와 고칠 방법을 한 줄로 알려요: %s', async (_, document, at, hint) => {
    const into = join(mkdtempSync(join(tmpdir(), 'pdd-')), 'Api');
    expect(await client([openapiFile(document), into])).toBe(1);
    const [, problem, ...others] = said;
    expect(others).toEqual([]);
    expect(problem.slice(0, problem.indexOf(': ')).trim()).toBe(at);
    expect(problem).toContain(hint);
    expect(existsSync(into)).toBe(false);
  });

  it('operationId가 겹치면 알려요', async () => {
    const twice = openapi({}, { '/a': { get: operation('read', {}) }, '/b': { get: operation('read', {}) } });
    expect(await client([openapiFile(twice), mkdtempSync(join(tmpdir(), 'pdd-'))])).toBe(1);
    expect(said.at(-1)).toContain('read: operationId가 같은');
  });

  const FEATURES = ['MemberImportVisibility', 'ExistentialAny', 'InternalImportsByDefault'];
  const FLAGS = [
    '-swift-version',
    '6',
    '-strict-concurrency=complete',
    '-warnings-as-errors',
    '-Werror',
    'ExplicitSendable',
    ...FEATURES.flatMap((feature) => ['-enable-upcoming-feature', feature]),
  ];

  /** 앱처럼 모듈을 `Api`와 `ApiTesting`으로 나눠 빌드하고 그 둘을 쓰는 실행 파일을 만들어요. */
  function built(into: string, main: string): string {
    const swiftc = (...args: string[]): void => {
      execFileSync('xcrun', ['swiftc', ...FLAGS, '-I', into, ...args], { cwd: into });
    };
    for (const [module, folder] of Object.entries({ Api: 'Sources', ApiTesting: 'Testing' })) {
      const sources = swiftIn(join(into, folder)).map((path) => join(folder, path));
      swiftc(
        '-emit-module',
        '-emit-library',
        '-static',
        '-enable-testing',
        '-module-name',
        module,
        '-o',
        `lib${module}.a`,
        ...sources,
      );
    }
    writeFileSync(join(into, 'main.swift'), main);
    swiftc('-L', into, '-lApi', '-lApiTesting', '-o', 'main', 'main.swift');
    return join(into, 'main');
  }

  const NOTE = {
    id: '1',
    kind: 'in-progress',
    author: { id: 'a', name: '민지' },
    editor: null,
    createdAt: '2027-01-01T00:00:00Z',
    dueAt: '2027-01-01T00:00:00.004Z',
    in: 3,
    scores: [0.5, null],
  };

  it.skipIf(process.platform !== 'darwin')(
    '만든 Swift가 앱의 설정으로 경고 없이 빌드되고 서버와 주고받아요',
    async () => {
      const into = mkdtempSync(join(tmpdir(), 'pdd-'));
      await client([openapiFile(NOTES), into]);
      const main = built(
        into,
        String.raw`
        import Api
        import ApiTesting
        import Foundation

        func failure(_ ask: () async throws -> Void) async -> String {
          do { try await ask() } catch {
            guard let error = error as? ApiError else { return "ApiError가 아니에요" }
            return "\(error.status.map(String.init) ?? "nil") \(error.message)"
          }
          return "실패하지 않았어요"
        }

        let server = URL(string: CommandLine.arguments[1])!
        let notes: any NotesApi = HTTPNotesApi(client: ApiClient(server: server))
        let since = Date(timeIntervalSince1970: 1_798_761_600.004)

        let note = try await notes.listNotes(q: "가+나 &=/?#%", kind: .완료, since: since, limit: nil, isPinned: false)[0]
        print(note.kind == .${'`in-progress`'}, note.editor == nil, note.memo == nil, note.scores)
        print(note.createdAt.timeIntervalSince1970)
        let saved = try await notes.saveNote(
          id: note.id, kind: note.kind, author: note.author, editor: note.editor, createdAt: note.createdAt,
          dueAt: note.dueAt, in: note.in, scores: note.scores, memo: note.memo, replies: [note]
        )
        print(saved.replies == [note])
        _ = try await notes.addNote(client: "a", dueAt: nil, default: nil)
        try await notes.removeNote(id: "가/나+다 &?#%")
        print(try await notes.import(id: "1", index: 2) == nil)

        print(await failure { _ = try await notes.readNote(id: "gone") })
        print(await failure { _ = try await notes.readNote(id: "broken") })
        print(await failure { _ = try await notes.readNote(id: "odd") })
        let slow = Task { try await notes.readNote(id: "slow") }
        try await Task.sleep(for: .milliseconds(200))
        slow.cancel()
        print(await failure { _ = try await slow.value })
        let nowhere = HTTPNotesApi(client: ApiClient(server: URL(string: "http://127.0.0.1:9")!))
        print(await failure { try await nowhere.removeNote(id: "1") })

        let readers = Task {
          for try await names in notes.watchReaders(id: "1") { print(names.map(\.name)) }
        }
        print(await failure { try await readers.value })
        print(await failure { for try await _ in notes.watchReaders(id: "gone") {} })
        print(await failure { for try await _ in notes.watchReaders(id: "odd") {} })
        let silent = (1...8).map { _ in Task { for try await _ in notes.watchReaders(id: "silent") {} } }
        try await Task.sleep(for: .milliseconds(200))
        try await notes.removeNote(id: "그사이")
        for one in silent {
          one.cancel()
          try await one.value
        }
        // 끊은 것을 서버가 알아채기 전에 끝나면, 앱이 끊었는지 프로그램이 꺼져서 끊겼는지 알 수 없어요.
        try await Task.sleep(for: .milliseconds(200))

        let fake = FakeNotesApi()
        print(await failure { for try await _ in fake.watchReaders(id: "1") {} })
        print(await failure { _ = try await fake.readNote(id: "1") })
        fake.onReadNote = { _ in throw ApiError(status: 404, message: "없어요.") }
        print(await failure { _ = try await fake.readNote(id: "1") })
        fake.onReadNote = { id in Note(
          id: id, kind: .work, author: Author(id: "a", name: ""), editor: nil, createdAt: since, dueAt: nil, in: 1,
          scores: [], memo: nil, replies: nil
        ) }
        print(try await fake.readNote(id: "7").id)
        `,
      );

      const received: unknown[] = [];
      const minji = [{ id: 'a', name: '민\u2028지' }];
      const feeds: Record<string, string> = {
        '/v1/notes/1/readers': `: 이어짐\n\ndata: []\n\ndata: ${JSON.stringify(minji)}\n\n`,
        '/v1/notes/odd/readers': 'data: {}\n\n',
      };
      let following = 0;
      const replies: Record<string, [number, string]> = {
        'GET /v1/notes': [200, JSON.stringify([NOTE])],
        'POST /v1/notes': [201, JSON.stringify(NOTE)],
        'GET /v1/notes/1/editors/2': [200, 'null'],
        'GET /v1/notes/gone': [404, '{"message":"없는 메모예요."}'],
        'GET /v1/notes/broken': [502, 'Bad Gateway'],
        'GET /v1/notes/odd': [200, '{}'],
        'GET /v1/notes/gone/readers': [404, '{"message":"없는 메모예요."}'],
      };
      const server = createServer((request, response) => {
        void text(request).then((body) => {
          const { pathname, searchParams } = new URL(request.url!, 'http://server');
          const at = `${request.method} ${pathname}`;
          if (searchParams.size) received.push(Object.fromEntries(searchParams));
          if (body) received.push(JSON.parse(body));
          if (request.method === 'DELETE') received.push(pathname.split('/').map(decodeURIComponent));
          if (at.endsWith('/slow')) return;
          if (feeds[pathname]) return response.end(feeds[pathname]);
          if (at.endsWith('/silent/readers')) {
            following += 1;
            response.write(': 이어짐\n\n');
            return response.on('close', () => (following -= 1));
          }
          const [status, reply] = replies[at] ?? (request.method === 'DELETE' ? [204, ''] : [200, body]);
          response.writeHead(status).end(reply);
        });
      });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const { port } = server.address() as AddressInfo;
      // 주소 끝의 빗금은 경로에 겹쳐 붙지 않아야 해요.
      const { stdout } = await promisify(execFile)(main, [`http://127.0.0.1:${port}/v1/`]);
      expect(following).toBe(0);
      server.closeAllConnections();
      server.close();

      const sent = { ...NOTE, createdAt: '2027-01-01T00:00:00.000Z' };
      expect(received).toEqual([
        { q: '가+나 &=/?#%', kind: '완료', since: '2027-01-01T00:00:00.004Z', isPinned: 'false' },
        { ...sent, replies: [sent] },
        { client: 'a', dueAt: null },
        ['', 'v1', 'notes', '가/나+다 &?#%'],
        ['', 'v1', 'notes', '그사이'],
      ]);
      expect(stdout.trim().split('\n')).toEqual([
        'true true true [Optional(0.5), nil]',
        '1798761600.0',
        'true',
        'true',
        '404 없는 메모예요.',
        '502 서버가 요청을 처리하지 못했어요. (502)',
        '200 서버가 보낸 것을 읽지 못했어요.',
        'nil 요청을 취소했어요.',
        'nil 서버에 닿지 못했어요. 연결을 확인하고 다시 해요.',
        '[]',
        '["민\u2028지"]',
        'nil 서버에 닿지 못했어요. 연결을 확인하고 다시 해요.',
        '404 없는 메모예요.',
        '200 서버가 보낸 것을 읽지 못했어요.',
        'nil 테스트가 정하지 않은 함수를 불렀어요: FakeNotesApi.onWatchReaders',
        'nil 테스트가 정하지 않은 함수를 불렀어요: FakeNotesApi.onReadNote',
        '404 없어요.',
        '7',
      ]);
    },
    60_000,
  );

  it.skipIf(process.platform !== 'darwin')(
    '이어서 받다가 끊기면 다시 잇고, 이어지지 않으면 까닭을 들고 있고, 서버가 거절하면 그만둬요',
    async () => {
      const into = mkdtempSync(join(tmpdir(), 'pdd-'));
      await client([openapiFile(NOTES), into]);
      const main = built(
        into,
        String.raw`
        @testable import Api

        let count = ApiLive<Int>()
        var opened = 0
        await count.follow {
          opened += 1
          print("이음", opened, count.value ?? -1, count.problem.text ?? "nil")
          return AsyncThrowingStream { continuation in
            if opened == 1 { continuation.yield(10) }
            continuation.finish(throwing: ApiError(status: opened < 3 ? nil : 404, message: "끊김 \(opened)"))
          }
        }
        print(count.value ?? -1, count.problem.text ?? "nil")

        let watching = Task { await count.follow { AsyncThrowingStream { $0.yield(7) } } }
        while count.value != 7 { await Task.yield() }
        print(count.problem.text ?? "nil")
        watching.cancel()
        await watching.value
        print("그만둠", count.problem.text ?? "nil")
        `,
      );
      const { stdout } = await promisify(execFile)(main);
      expect(stdout.trim().split('\n')).toEqual([
        '이음 1 -1 nil',
        '이음 2 10 nil',
        '이음 3 10 끊김 2',
        '10 끊김 3',
        'nil',
        '그만둠 nil',
      ]);
    },
    60_000,
  );

  it.skipIf(process.platform !== 'darwin')(
    '늦게 온 옛 답은 버리고, 하는 동안 또 시킨 일은 무시하고, 안 되면 까닭을 들고 다시 받아요',
    async () => {
      const into = mkdtempSync(join(tmpdir(), 'pdd-'));
      await client([openapiFile(NOTES), into]);
      const main = built(
        into,
        String.raw`
        @testable import Api

        let titles = ApiLoad<[String]>()
        var answers: [CheckedContinuation<[String], any Error>] = []
        let load = { await titles.load { try await withCheckedThrowingContinuation { answers.append($0) } } }
        let early = Task { await load() }
        await Task.yield()
        let late = Task { await load() }
        await Task.yield()
        answers[1].resume(returning: ["새것"])
        await late.value
        answers[0].resume(returning: ["옛것"])
        await early.value
        print(titles.value ?? [], titles.problem.text ?? "nil")
        let missed = Task { await load() }
        await Task.yield()
        answers[2].resume(throwing: ApiError(status: 500, message: "못 받았어요."))
        await missed.value
        print(titles.value ?? [], titles.problem.text ?? "nil")
        let left = Task { await load() }
        await Task.yield()
        titles.value = ["고친 것"]
        answers[3].resume(throwing: ApiError(status: 500, message: "늦었어요."))
        await left.value
        print(titles.value ?? [], titles.problem.text ?? "nil")
        await titles.load { throw ApiError.cancelled }
        await titles.load { throw CancellationError() }
        print(titles.problem.text ?? "nil")

        let numbers = ApiLoad<[Int]>()
        var counts: [CheckedContinuation<[Int], any Error>] = []
        let count = { await numbers.load { try await withCheckedThrowingContinuation { counts.append($0) } } }
        let first = Task { await count() }
        await Task.yield()
        numbers.value?.append(1)
        let second = Task { await count() }
        await Task.yield()
        counts[1].resume(throwing: ApiError.cancelled)
        await second.value
        counts[0].resume(returning: [2])
        await first.value
        print(numbers.value ?? [])

        let saving = ApiAction()
        var saved = 0
        let reload: @MainActor () -> Void = { print("다시 받음", saved, saving.isRunning) }
        await saving.run(reload: reload) {
          print(saving.isRunning)
          await saving.run(reload: reload) { saved += 1 }
          throw ApiError(status: 409, message: "이미 있어요.")
        }
        print(saved, saving.isRunning, saving.problem.text ?? "nil")
        await saving.run(reload: reload) { saved += 1 }
        print(saved, saving.isRunning, saving.problem.text ?? "nil")
        `,
      );
      const { stdout } = await promisify(execFile)(main);
      expect(stdout.trim().split('\n')).toEqual([
        '["새것"] nil',
        '["새것"] 못 받았어요.',
        '["고친 것"] nil',
        'nil',
        '[2]',
        'true',
        '다시 받음 0 true',
        '0 false 이미 있어요.',
        '다시 받음 1 true',
        '1 false nil',
      ]);
    },
    60_000,
  );
});
