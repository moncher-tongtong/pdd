import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check } from './check.command.js';
import { node, split } from '../../test/base.js';
import type { Mutate } from '../../test/base.js';

function files(definition: string, structure: string): [string, string] {
  const folder = mkdtempSync(join(tmpdir(), 'pdd-'));
  const paths: [string, string] = [join(folder, 'map.json'), join(folder, 'structure.json')];
  writeFileSync(paths[0], definition);
  writeFileSync(paths[1], structure);
  return paths;
}

const flagged: Mutate = (m) => {
  for (const id of ['styles', 'store', 'camera.dial']) node(m, id).flags = ['styles'];
};

describe('check', () => {
  it('코드와 맵이 맞으면 문제가 없어요', async () => {
    const { definition, structure } = split(flagged);
    expect(await check(...files(JSON.stringify(definition), JSON.stringify(structure)))).toEqual([]);
  });

  it('맞지 않는 곳을 알려요', async () => {
    const { definition, structure } = split(flagged);
    structure.nodes.push({ anchor: 'CartView', kind: 'screen', name: 'CartView' });
    expect(await check(...files(JSON.stringify(definition), JSON.stringify(structure)))).toContain(
      'CartView: 설명이 없어요. product/map.json의 nodes에 code로 적어요',
    );
  });

  it('정의가 깨져도 멈추지 않고 문제로 알려요', async () => {
    const [definition, structure] = files('{\n<<<<<<< HEAD\n', JSON.stringify(split().structure));
    const problems = await check(definition, structure);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('JSON으로 읽지 못했어요');
  });

  it('스캐너가 약속과 다른 구조를 보내면 알려요', async () => {
    const [definition, structure] = files(JSON.stringify(split().definition), '{"nodes": [], "links": []}');
    expect(await check(definition, structure)).toEqual(['스캐너가 보낸 구조 $.tests: 꼭 적어야 해요']);
  });
});
