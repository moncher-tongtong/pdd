type FieldType =
  | 'text'
  | 'figma'
  | 'texts'
  | 'id'
  | 'ids'
  | 'number'
  | 'boolean'
  | 'tests'
  | 'choice'
  | 'list'
  | 'object'
  | 'seconds'
  | 'outcomes';

export interface Field {
  type: FieldType;
  required?: boolean;
  nullable?: boolean;
  of?: string;
  choices?: readonly string[];
  low?: number;
}

const SEGMENT = '[a-z0-9]+(?:-[a-z0-9]+)*';
const ID_RE = new RegExp(`^${SEGMENT}(?:\\.${SEGMENT})*$`);
const TEST_RE = /^[A-Za-z_][A-Za-z0-9_]*\/\S(?:.*\S)?$/;

export const text: Field = { type: 'text', required: true };
export const id: Field = { type: 'id', required: true };
export const list = (of: string, low = 1, required = false): Field => ({ type: 'list', of, low, required });

/** 이름으로 서로를 가리키는 모양의 묶음이에요. */
export type Specs = Record<string, Record<string, Field>>;

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown): boolean => typeof value === 'string' && value.trim() !== '';

/** 화면이 링크로 걸고 나중에 AI가 여는 주소라서 다른 곳은 받지 않아요. */
function isFigma(value: unknown): boolean {
  const url = URL.parse(String(value));
  return url?.protocol === 'https:' && /^(www\.)?figma\.com$/.test(url.hostname);
}

/** 사람이 적은 글을 앞뒤 공백 없이 다듬고, 비워 둔 칸과 줄은 적지 않은 것으로 봐요. */
export function tidied(value: unknown): unknown {
  if (typeof value === 'string') return value.trim();
  const isFilled = (item: unknown): boolean => item !== '';
  if (Array.isArray(value)) return value.map(tidied).filter(isFilled);
  if (!isObject(value)) return value;
  const fields = Object.entries(value).map(([key, item]): [string, unknown] => [key, tidied(item)]);
  return Object.fromEntries(fields.filter(([, item]) => isFilled(item)));
}

/** 값이 묶음에서 이름으로 고른 모양인지 보고 틀린 곳을 돌려줘요. 무엇의 모양인지는 모르고 적힌 대로만 봐요. */
export function shapeErrors(value: unknown, specs: Specs, name: string, path: string): string[] {
  const spec = specs[name];
  if (!isObject(value)) return [`${path}: 객체여야 해요`];
  const errors = Object.keys(value)
    .filter((key) => !(key in spec))
    .sort()
    .map((key) => `${path}.${key}: 모르는 키예요`);
  for (const [key, field] of Object.entries(spec)) {
    if (key in value) errors.push(...valueErrors(value[key], field, specs, `${path}.${key}`));
    else if (field.required) errors.push(`${path}.${key}: 꼭 적어야 해요`);
  }
  return errors;
}

function valueErrors(value: unknown, field: Field, specs: Specs, path: string): string[] {
  if (value === null && field.nullable) return [];
  const low = field.low ?? 1;
  const short = [`${path}: 항목이 ${low}개 이상인 목록이어야 해요`];
  const listOf = (check: (item: unknown) => string | null): string[] => {
    if (!Array.isArray(value) || value.length < low) return short;
    return value.flatMap((item, i) => {
      const problem = check(item);
      return problem ? [`${path}[${i}]: ${problem}`] : [];
    });
  };
  const idProblem = (item: unknown): string | null =>
    typeof item === 'string' && ID_RE.test(item)
      ? null
      : '영어 소문자, 숫자, -만 쓸 수 있고 마침표(.)는 element id에만 써요';
  const textProblem = (item: unknown): string | null =>
    isText(item) ? null : '비어 있지 않은 문자열이어야 해요';

  switch (field.type) {
    case 'text':
      return isText(value) ? [] : [`${path}: 비어 있지 않은 문자열이어야 해요`];
    case 'figma':
      return isFigma(value) ? [] : ['Figma 주소는 https://www.figma.com/ 으로 시작해야 해요.'];
    case 'texts':
      return listOf(textProblem);
    case 'id': {
      const problem = idProblem(value);
      return problem ? [`${path}: ${problem}`] : [];
    }
    case 'ids':
      return listOf(idProblem);
    case 'number':
      return Number.isInteger(value) && (value as number) >= 1 ? [] : [`${path}: 1 이상의 정수여야 해요`];
    case 'boolean':
      return typeof value === 'boolean' ? [] : [`${path}: true나 false여야 해요`];
    case 'tests':
      return listOf((item) =>
        typeof item === 'string' && TEST_RE.test(item) ? null : "'Suite/테스트 이름' 형식이어야 해요",
      );
    case 'choice':
      return field.choices!.includes(value as string)
        ? []
        : [`${path}: ${field.choices!.join(', ')} 가운데 하나여야 해요`];
    case 'list':
      if (!Array.isArray(value) || value.length < low) return short;
      return value.flatMap((item, i) => shapeErrors(item, specs, field.of!, `${path}[${i}]`));
    case 'object':
      return shapeErrors(value, specs, field.of!, path);
    case 'seconds':
      return typeof value === 'number' && Number.isFinite(value)
        ? []
        : [`${path}: 초로 적은 시각이어야 해요`];
    case 'outcomes':
      if (!isObject(value)) return [`${path}: 객체여야 해요`];
      return Object.entries(value)
        .filter(([, outcome]) => !field.choices!.includes(outcome as string))
        .map(([test]) => `${path}.${test}: ${field.choices!.join(', ')} 가운데 하나여야 해요`);
  }
}

/** 에이전트가 이 모양으로 답하게 묶음에서 이름으로 고른 모양을 JSON Schema로 적어요. */
export function jsonSchema(specs: Specs, name: string): object {
  const fields = Object.entries(specs[name]);
  return {
    type: 'object',
    properties: Object.fromEntries(fields.map(([key, field]) => [key, fieldSchema(field, specs)])),
    required: fields.filter(([, field]) => field.required).map(([key]) => key),
    additionalProperties: false,
  };
}

function fieldSchema(field: Field, specs: Specs): object {
  switch (field.type) {
    case 'text':
      return { type: 'string' };
    case 'texts':
      return { type: 'array', items: { type: 'string' } };
    case 'id':
      return { type: 'string', pattern: ID_RE.source };
    case 'tests':
      return { type: 'array', items: { type: 'string', pattern: TEST_RE.source } };
    case 'choice':
      return { type: 'string', enum: field.choices };
    case 'list':
      return { type: 'array', items: jsonSchema(specs, field.of!) };
    case 'object':
      return jsonSchema(specs, field.of!);
    default:
      throw new Error(`${field.type}: JSON Schema로 옮길 줄 몰라요`);
  }
}
