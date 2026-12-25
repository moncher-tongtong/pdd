import { ALL_ON, FOUND } from '../../../test/base.js';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SqliteCodeStructureRepository } from '../../infrastructure/sqlite/sqlite-code-structure.repository.js';
import { Place } from '../../place.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { FlagSource } from './interfaces/flag-source.interface.js';
import type { RemoteFlagState } from './interfaces/flag-source.interface.js';
import { RemoteFlagService } from './remote-flag.service.js';

function service(read: FlagSource['read']): RemoteFlagService {
  const structures = new CodeStructureService(
    new SqliteCodeStructureRepository(new ProjectDatabase(':memory:')),
  );
  structures.receive({
    ...FOUND,
    flags: ['hello', 'checkout', 'dial'].map((key) => ({
      name: key,
      key,
      uses: [{ file: 'A.swift', line: 1 }],
    })),
  });
  return new RemoteFlagService(
    structures,
    new (class extends FlagSource {
      read = read;
    })(),
    new Place('shop', 'maker', '/data/projects/shop'),
    ALL_ON,
  );
}

describe('플래그', () => {
  it('코드의 플래그마다 원격 값을 붙이고 플래그 서비스에만 있는 플래그를 따로 알려요', async () => {
    expect(await service(async () => ({ hello: 'on', checkout: 'partial', legacy: 'off' })).read()).toEqual({
      flags: [
        { key: 'hello', state: 'on' },
        { key: 'checkout', state: 'partial' },
        { key: 'dial', state: 'missing' },
      ],
      stale: ['legacy'],
      notes: [],
    });
  });

  it('원격을 잇지 않았으면 상태를 모른다고 하고 까닭을 적어요', async () => {
    const read = await service(async () => undefined).read();
    expect(read.flags.map((flag) => flag.state)).toEqual(['unknown', 'unknown', 'unknown']);
    expect(read.notes).toEqual(['플래그를 읽을 서비스를 연결하지 않았어요']);
  });

  it('원격이 모르는 값을 주면 그 플래그만 모른다고 하고 까닭을 적어요', async () => {
    const read = await service(async () => ({
      hello: 'maybe' as RemoteFlagState,
      checkout: 'off',
      dial: 'on',
    })).read();
    expect(read.flags.map((flag) => flag.state)).toEqual(['unknown', 'off', 'on']);
    expect(read.notes).toEqual(['플래그 서비스에서 알 수 없는 플래그 값을 받았어요 (hello: maybe)']);
  });
});
