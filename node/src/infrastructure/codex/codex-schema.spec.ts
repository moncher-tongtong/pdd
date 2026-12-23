import { IDEA_SPECS } from '../../features/idea/constants/idea.constant.js';
import { BUILD_SPECS } from '../../features/request-build/constants/request-build.constant.js';
import { PRD_SPECS } from '../../features/request-prd/constants/request-prd.constant.js';
import { jsonSchema } from '../../utils/shape.util.js';
import { strict, withoutNulls } from './codex-schema.js';

interface Shape {
  properties?: Record<string, Shape>;
  required?: string[];
  items?: Shape;
  anyOf?: Shape[];
}

/** Codex는 이런 모양이 하나라도 있으면 시키자마자 거절해요. */
function loose(shape: Shape): string[] {
  const { properties = {}, required = [], items, anyOf = [] } = shape;
  const missing = Object.keys(properties).filter((key) => !required.includes(key));
  return [...missing, ...[...Object.values(properties), ...anyOf, ...(items ? [items] : [])].flatMap(loose)];
}

describe('Codex에게 주는 답의 모양', () => {
  it.each([
    ['정리', jsonSchema(IDEA_SPECS, 'summary')],
    ['PRD', jsonSchema(PRD_SPECS, 'prd')],
    ['만든 결과', jsonSchema(BUILD_SPECS, 'outcome')],
  ])('%s의 어느 깊이에도 적지 않아도 되는 칸을 남기지 않아요', (_, schema) => {
    expect(loose(schema)).not.toEqual([]);
    expect(loose(strict(schema))).toEqual([]);
  });

  it('비울 수 있던 칸만 비울 수 있고, 비운 칸은 적지 않은 것이 돼요', () => {
    const text = { type: 'string' };
    expect(strict({ properties: { a: text, b: text }, required: ['a'] })).toEqual({
      properties: { a: text, b: { anyOf: [text, { type: 'null' }] } },
      required: ['a', 'b'],
    });
    expect(withoutNulls({ a: '', b: null, c: [{ d: null, e: false }], f: [] })).toEqual({
      a: '',
      c: [{ e: false }],
      f: [],
    });
  });
});
