import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException } from '@nestjs/common';
import { SqliteDatabase } from '../../infrastructure/sqlite/sqlite-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import type { FeatureProposal } from './entities/feature-request.entity.js';
import { FeatureRequestService } from './feature-request.service.js';

const PROPOSAL: FeatureProposal = { label: '공유', idea: '사진을 친구에게 보내고 싶어요.', deployNow: false };

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'pdd-requests-'));
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(root, { recursive: true });
});

const started = (): FeatureRequestService =>
  new FeatureRequestService(
    new SqliteFeatureRequestRepository(new SqliteDatabase(join(root, 'app', 'pdd.db'))),
  );

describe('기능 요청', () => {
  it('서버를 다시 띄워도 남아 있고 나중에 받은 것부터 내놓아요', () => {
    vi.useFakeTimers({ now: 1000 });
    const service = started();
    expect(service.list()).toEqual([]);
    const figma = 'https://www.figma.com/design/abc/App';
    const received = [PROPOSAL, { ...PROPOSAL, figma, deployNow: true }].map((form) => {
      vi.advanceTimersByTime(1500);
      return service.propose(form);
    });
    expect(started().list()).toEqual(received.toReversed());
  });

  it('앞뒤 공백을 지우고 비워 둔 칸은 적지 않은 것으로 봐요', () => {
    const request = started().propose({ ...PROPOSAL, label: ' 공유 ', figma: ' ' });
    expect(request.label).toBe('공유');
    expect(request).not.toHaveProperty('figma');
  });

  it('빠진 칸이 있거나 Figma가 아닌 주소면 받지 않아요', () => {
    const service = started();
    const figma = (address: string) => () => service.propose({ ...PROPOSAL, figma: address });
    for (const form of [undefined, { ...PROPOSAL, idea: ' ' }, { ...PROPOSAL, deployNow: 'yes' }]) {
      expect(() => service.propose(form)).toThrow(BadRequestException);
    }
    for (const address of ['javascript:alert(1)', 'https://figma.com.evil.example/a', '첫 화면']) {
      expect(figma(address)).toThrow('Figma 주소');
    }
    expect(service.list()).toEqual([]);
    expect(figma('https://www.figma.com/design/abc/App?node-id=1-2')).not.toThrow();
  });
});
