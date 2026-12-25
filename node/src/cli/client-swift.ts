import type { Contract, Enum, Field, Request, Struct } from './client-contract.js';
import { API_ACTION, API_CLIENT, API_LIVE, API_LOAD, API_PROBLEM, PROBLEM_TEXT } from './client-runtime.js';

/** 만든 파일은 모두 이렇게 시작해요. 다른 버전이 만든 파일도 알아보게 바꾸지 않아요. */
export const MARK = '// `pdd client`';
const HEADER = `${MARK} 명령이 서버의 OpenAPI에서 만들었어요. 고치지 말고 서버를 고친 뒤에 다시 만들어요.`;

const KEYWORDS = new Set(
  (
    'Any Protocol Self Type as associatedtype await break case catch class continue default defer deinit do else enum ' +
    'extension fallthrough false fileprivate for func guard if import in init inout internal is let nil operator ' +
    'precedencegroup private protocol public repeat rethrows return self static struct subscript super switch throw ' +
    'throws true try typealias var where while'
  ).split(' '),
);

const named = (name: string): string =>
  /^[A-Za-z_]\w*$/.test(name) && !KEYWORDS.has(name) ? name : `\`${name}\``;

const capitalized = (name: string): string => name[0].toUpperCase() + name.slice(1);

const isOptional = ({ type, isRequired }: Field): boolean => type.isNullable || !isRequired;
const typed = (field: Field): string => `${field.type.name}${isOptional(field) ? '?' : ''}`;
const declared = (field: Field): string => `${named(field.name)}: ${typed(field)}`;
/** 부르는 쪽의 이름표에는 예약어도 그대로 적어요. 감싸면 경고예요. */
const passed = ({ name }: Field): string => `${name}: ${named(name)}`;

const indented = (text: string): string => text.replace(/^(?=.)/gm, '  ');

const file = (imports: string[], blocks: string[]): string =>
  [HEADER, ...(imports.length ? [imports.join('\n')] : []), ...blocks].join('\n\n') + '\n';

/**
 * 공개 선언에 `Date`가 있을 때만 들여와요. 쓰지 않는 `public import`는 경고예요. Foundation을 통째로 들여오면
 * 가짜에서 스키마의 `Category`, `Progress`, `Timer`와 이름이 겹쳐요.
 */
const foundation = (types: string[]): string[] =>
  types.some((type) => /\bDate\b/.test(type)) ? ['public import struct Foundation.Date'] : [];

/** 계약을 옮긴 Swift 파일들이에요. 열쇠는 내놓을 폴더에서 본 경로예요. */
export function swiftFiles({ structs, enums, requests }: Contract): Map<string, string> {
  const files = new Map([
    ['Sources/ApiAction.swift', `${HEADER}\n\n${API_ACTION}`],
    ['Sources/ApiClient.swift', `${HEADER}\n\n${API_CLIENT}`],
    ['Sources/ApiLive.swift', `${HEADER}\n\n${API_LIVE}`],
    ['Sources/ApiLoad.swift', `${HEADER}\n\n${API_LOAD}`],
    ['Sources/ApiProblem.swift', `${HEADER}\n\n${API_PROBLEM}`],
    ['Sources/ProblemText.swift', `${HEADER}\n\n${PROBLEM_TEXT}`],
    ['Sources/Schemas.swift', schemas(structs, enums)],
    // 요청이 하나도 없어도 `ApiTesting`이 비어 있으면 앱이 빌드되지 않아요.
    ['Testing/ApiTesting.swift', `${HEADER}\n`],
  ]);
  for (const tag of new Set(requests.map((request) => request.tag))) {
    const tagged = requests.filter((request) => request.tag === tag);
    const imports = foundation(tagged.flatMap((request) => [...inputs(request).map(typed), answer(request)]));
    files.set(`Sources/${tag}Api.swift`, file(imports, [contract(tag, tagged), http(tag, tagged)]));
    files.set(`Testing/Fake${tag}Api.swift`, file(['public import Api', ...imports], [fake(tag, tagged)]));
  }
  return files;
}

function schemas(structs: Struct[], enums: Enum[]): string {
  return file(foundation(structs.flatMap(({ fields }) => fields.map(typed))), [
    ...structs.map(({ name, fields }) => {
      const isIdentifiable = fields.some((field) => field.name === 'id' && !isOptional(field));
      const conformances = `Codable, Equatable, Hashable, ${isIdentifiable ? 'Identifiable, ' : ''}Sendable`;
      const parts = [
        fields.map((field) => `public var ${declared(field)}`).join('\n'),
        block(
          `public init(${fields.map(declared).join(', ')})`,
          fields.map(({ name }) => `self.${named(name)} = ${named(name)}`).join('\n'),
        ),
        ...explicitNulls(fields, 'public '),
      ];
      return block(`public struct ${name}: ${conformances}`, parts.filter(Boolean).join('\n\n'));
    }),
    ...enums.map(({ name, values }) =>
      block(
        `public enum ${name}: String, Codable, Sendable`,
        values.map((value) => `case ${named(value)}`).join('\n'),
      ),
    ),
  ]);
}

const block = (head: string, body: string): string =>
  body ? `${head} {\n${indented(body)}\n}` : `${head} {}`;

/** 컴파일러가 만드는 인코딩은 nil인 칸을 빼요. 서버가 null이라도 꼭 받는 칸이 있으면 직접 적어요. */
function explicitNulls(fields: Field[], access: string): string[] {
  if (!fields.some(({ type, isRequired }) => type.isNullable && isRequired)) return [];
  const encoded = fields.map(({ name, isRequired }) => {
    const encode = isRequired ? 'encode' : 'encodeIfPresent';
    return `try container.${encode}(self.${named(name)}, forKey: .${named(name)})`;
  });
  return [
    block('private enum CodingKeys: CodingKey', `case ${fields.map(({ name }) => named(name)).join(', ')}`),
    block(
      `${access}func encode(to encoder: any Encoder) throws`,
      ['var container = encoder.container(keyedBy: CodingKeys.self)', ...encoded].join('\n'),
    ),
  ];
}

const inputs = ({ parameters, query, body }: Request): Field[] => [
  ...parameters,
  ...query,
  ...(body?.fields ?? []),
];

const answer = ({ answer }: Request): string =>
  answer ? `${answer.name}${answer.isNullable ? '?' : ''}` : '';

/** `async`부터 돌려주는 타입까지예요. `thrown`은 던지는 타입이에요. */
const effects = (request: Request, thrown: string): string =>
  request.isLive
    ? `-> AsyncThrowingStream<${answer(request)}, any Error>`
    : `async throws${thrown}${answer(request) && ` -> ${answer(request)}`}`;

const signature = (request: Request): string =>
  `func ${named(request.id)}(${inputs(request).map(declared).join(', ')}) ${effects(request, '(ApiError)')}`;

const contract = (tag: string, requests: Request[]): string =>
  block(`@MainActor\npublic protocol ${tag}Api`, requests.map(signature).join('\n'));

function http(tag: string, requests: Request[]): string {
  const own = requests.filter(({ body }) => body && !body.name);
  return block(
    `/// 서버에 HTTP로 물어요.\npublic struct HTTP${tag}Api: ${tag}Api`,
    [
      'private let client: ApiClient',
      block('public init(client: ApiClient)', 'self.client = client'),
      ...requests.map((request) => block(`public ${signature(request)}`, sent(request))),
      ...own.map((request) =>
        block(
          `private struct ${bodyName(request)}: Encodable`,
          [
            request.body!.fields.map((field) => `let ${declared(field)}`).join('\n'),
            ...explicitNulls(request.body!.fields, ''),
          ].join('\n\n'),
        ),
      ),
    ].join('\n\n'),
  );
}

const bodyName = ({ id, body }: Request): string => body?.name ?? `${capitalized(id)}Body`;

/** 매개변수 이름이 `client`여도 되게 `self`를 붙여요. */
function sent(request: Request): string {
  const { method, path, parameters, query, body } = request;
  const texts = new Map(parameters.map((field) => [`{${field.name}}`, asText(field)]));
  const segments = path.split('/').filter(Boolean);
  const lines = [
    `method: "${method}"`,
    `path: [${segments.map((segment) => texts.get(segment) ?? JSON.stringify(segment)).join(', ')}]`,
  ];
  if (query.length)
    lines.push(`query: [${query.map((field) => `"${field.name}": ${asText(field)}`).join(', ')}]`);
  if (body) lines.push(`body: ${bodyName(request)}(${body.fields.map(passed).join(', ')})`);
  const send = request.isLive ? 'self.client.stream' : 'try await self.client.send';
  return `${send}(ApiRequest(\n${indented(lines.join(',\n'))}\n))`;
}

/** 경로와 쿼리에 넣을 글자로 바꾸는 식이에요. */
function asText(field: Field): string {
  const name = named(field.name);
  switch (field.type.name) {
    case 'String':
      return name;
    case 'Date':
      return isOptional(field) ? `${name}.map(ApiClient.text)` : `ApiClient.text(${name})`;
    case 'Int':
    case 'Double':
    case 'Bool':
      return isOptional(field) ? `${name}.map { "\\($0)" }` : `"\\(${name})"`;
    default:
      return `${name}${isOptional(field) ? '?' : ''}.rawValue`;
  }
}

function fake(tag: string, requests: Request[]): string {
  const name = `Fake${tag}Api`;
  return block(
    `/// 테스트에 넣는 가짜예요. 테스트가 부를 함수의 \`on…\`을 정해 둬요.\n@MainActor\npublic final class ${name}: ${tag}Api`,
    [
      ...requests.map((request) => {
        const on = `on${capitalized(request.id)}`;
        const labels = inputs(request).map((field) => `_ ${declared(field)}`);
        const ignored = labels.length ? ` ${labels.map(() => '_').join(', ')} in` : '';
        const problem = `ApiError(status: nil, message: "테스트가 정하지 않은 함수를 불렀어요: ${name}.${on}")`;
        const returned = request.isLive || request.answer ? effects(request, '') : 'async throws -> Void';
        return [
          `public var ${on}: @MainActor (${labels.join(', ')}) ${returned} = {${ignored}`,
          `  ${request.isLive ? `AsyncThrowingStream { $0.finish(throwing: ${problem}) }` : `throw ${problem}`}`,
          '}',
        ].join('\n');
      }),
      'public init() {}',
      ...requests.map((request) => {
        const call = `on${capitalized(request.id)}(${inputs(request)
          .map(({ name }) => named(name))
          .join(', ')})`;
        if (request.isLive) return block(`public ${signature(request)}`, call);
        return block(
          `public ${signature(request)}`,
          [
            'do {',
            `  ${request.answer ? 'return ' : ''}try await ${call}`,
            '} catch {',
            '  throw error as? ApiError ?? ApiError(status: nil, message: "\\(error)")',
            '}',
          ].join('\n'),
        );
      }),
    ].join('\n\n'),
  );
}
