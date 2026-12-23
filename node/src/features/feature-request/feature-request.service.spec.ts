import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileFeatureRequestRepository } from '../../infrastructure/file/file-feature-request.repository.js';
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
  new FeatureRequestService(new FileFeatureRequestRepository(join(root, 'requests')));

describe('기능 요청', () => {
  it('서버를 다시 띄워도 받은 순서대로 남아 있어요', () => {
    vi.useFakeTimers({ now: 1000 });
    const service = started();
    expect(service.list()).toEqual([]);
    for (const label of ['하나', '둘', '셋']) {
      service.propose({ ...PROPOSAL, label });
      vi.advanceTimersByTime(1000);
    }
    expect(started().list()).toMatchObject([
      { ...PROPOSAL, label: '하나', createdAt: 1 },
      { label: '둘' },
      { label: '셋' },
    ]);
  });

  it('빠진 칸과 Figma가 아닌 주소를 짚어 줘요', () => {
    const service = started();
    const figma = (address: string): string[] => service.errors({ ...PROPOSAL, figma: address });
    expect(service.errors(PROPOSAL)).toEqual([]);
    expect(service.errors({ label: '공유', deployNow: 'yes' })).toEqual([
      '$.idea: 꼭 적어야 해요',
      '$.deployNow: true나 false여야 해요',
    ]);
    expect(figma('https://www.figma.com/design/abc/App?node-id=1-2')).toEqual([]);
    for (const address of ['javascript:alert(1)', 'https://figma.com.evil.example/a', '첫 화면']) {
      expect(figma(address)).toHaveLength(1);
    }
  });
});
