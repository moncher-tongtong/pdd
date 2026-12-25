import { globSync, readFileSync } from 'node:fs';
import type { OpenApi } from '../utils/api-change.util.js';
import type { Sent } from './qa-backend.js';

/** 앱의 코드는 부르는데 `sent`에 없는 요청을 `GET /books/{id}`처럼 적어 내놓아요. */
export function unsent(api: string, folders: string[], sent: Sent[]): string[] {
  const { paths } = JSON.parse(readFileSync(api, 'utf8')) as OpenApi;
  const code = globSync(folders.map((folder) => `${folder}/**/*.swift`))
    .map((path) => readFileSync(path, 'utf8'))
    .join('\n');
  const requests = Object.entries(paths)
    .flatMap(([path, operations]) =>
      Object.entries(operations).map(([method, { operationId }]) => ({
        name: `${method.toUpperCase()} ${path}`,
        method: method.toUpperCase(),
        segments: path.split('/'),
        isCalled: new RegExp(`\\.${operationId}\\(`).test(code),
      })),
    )
    // `/books/recent`는 `/books/{id}`에도 맞아서, 적힌 그대로인 칸이 많은 것부터 맞춰 봐요.
    .toSorted((one, other) => blanks(one.segments) - blanks(other.segments));
  const seen = new Set(
    sent.map(({ method, path }) => {
      const parts = path.split('/');
      return requests.find((request) => request.method === method && fits(parts, request.segments));
    }),
  );
  return requests
    .filter((request) => request.isCalled && !seen.has(request))
    .map(({ name }) => name)
    .toSorted();
}

const isBlank = (segment: string): boolean => segment.startsWith('{');
const blanks = (segments: string[]): number => segments.filter(isBlank).length;
const fits = (parts: string[], segments: string[]): boolean =>
  parts.length === segments.length &&
  segments.every((segment, index) => isBlank(segment) || segment === parts[index]);
