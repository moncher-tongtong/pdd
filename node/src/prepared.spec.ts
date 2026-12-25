import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { prepared } from './prepared.js';
import { Settings } from './settings.js';

it('열지 못하는 데이터가 있으면 첫 요청을 기다리지 않고 바로 멈춰요', async () => {
  const data = mkdtempSync(join(tmpdir(), 'pdd-prepared-'));
  const newer = new DatabaseSync(join(data, 'pdd.db'));
  newer.exec('PRAGMA user_version = 1000');
  newer.close();
  const settings = new Settings(
    data,
    'https://pdd.example',
    {
      id: 'pdd',
      secret: 'secret',
      web: 'https://github.example',
      api: 'https://github.example',
      actions: 'https://github.example',
    },
    { url: 'https://admin.pdd.example', operators: [] },
  );
  await expect(prepared(settings)).rejects.toThrow('더 새로운 버전의 서버가 만든 파일');
  rmSync(data, { recursive: true });
});
