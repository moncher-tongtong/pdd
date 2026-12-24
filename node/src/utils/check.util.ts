import { isObject } from './shape.util.js';

/** 다른 프로그램이 준 값이 약속한 모양인지 봐요. */
export type Check = (value: unknown) => boolean;

/** 칸마다 하나씩 있어야 해요. 새 칸을 검사하지 않고 쓰면 컴파일되지 않아요. */
export type Checks<Shape> = { [Field in keyof Shape]-?: Check };

export const isText: Check = (value) => typeof value === 'string';

export const like =
  (shape: RegExp): Check =>
  (value) =>
    typeof value === 'string' && shape.test(value);

export const isUuid = like(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
/** git 커밋의 이름이에요. */
export const isCommit = like(/^[0-9a-f]{40}([0-9a-f]{24})?$/);

export const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);

export const nullable =
  (check: Check): Check =>
  (value) =>
    value === null || check(value);

export const listOf =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);

export const areTexts = listOf(isText);

/** 이름은 무엇이든 되고, 그 값이 모두 `check`를 지나야 해요. */
export const recordOf =
  (check: Check): Check =>
  (value) =>
    isObject(value) && Object.values(value).every(check);

/** 모르는 칸은 받아요. 새 판이 칸을 더해 보내도 옛 판이 거절하지 않아요. */
export const shaped =
  <Shape = never>(checks: Checks<NoInfer<Shape>>): Check =>
  (value) =>
    isObject(value) && Object.entries<Check>(checks).every(([field, check]) => check(value[field]));
