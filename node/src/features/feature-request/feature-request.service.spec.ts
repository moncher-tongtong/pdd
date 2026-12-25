import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectDatabase } from '../../infrastructure/sqlite/project-database.js';
import { SqliteFeatureRequestRepository } from '../../infrastructure/sqlite/sqlite-feature-request.repository.js';
import { FROM_IDEA } from '../../../test/base.js';
import { FeatureRequestService } from './feature-request.service.js';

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
    new SqliteFeatureRequestRepository(new ProjectDatabase(join(root, 'app', 'pdd.db'))),
  );

describe('기능 요청', () => {
  it('서버를 다시 띄워도 남아 있고 나중에 연 것부터 내놓아요', () => {
    vi.useFakeTimers({ now: 1000 });
    const service = started();
    expect(service.list()).toEqual([]);
    const share = { id: 'a', label: '공유', idea: '사진을 보내고 싶어요.', ...FROM_IDEA };
    const figma = 'https://www.figma.com/design/abc/App';
    const opened = [share, { ...share, id: 'b', figma, direct: true }].map((request) => {
      vi.advanceTimersByTime(1500);
      return service.open(request);
    });
    service.chooseDeploy('b', true);
    expect(started().list()).toEqual([{ ...opened[1], deployNow: true }, opened[0]]);
  });

  it('지운 것만 지운 때와 함께 알려 주고, 받은 적이 없거나 다시 받은 것은 지운 것으로 치지 않아요', () => {
    vi.useFakeTimers({ now: 1000 });
    const service = started();
    const share = { id: 'a', label: '공유', idea: '사진을 보내고 싶어요.', ...FROM_IDEA };
    for (const removedAt of [2.5, 4]) {
      service.open(share);
      expect(service.removed(['a', 'unknown'])).toEqual([]);
      vi.advanceTimersByTime(1500);
      service.remove('a');
      expect(started().removed(['a', 'unknown'])).toEqual([{ request: 'a', removedAt }]);
    }
  });

  it('지운 뒤에 서버의 시계가 뒤로 가도 다시 받은 요청은 지운 때보다 먼저 받은 것이 되지 않아요', () => {
    vi.useFakeTimers({ now: 5000 });
    const service = started();
    const share = { id: 'a', label: '공유', idea: '사진을 보내고 싶어요.', ...FROM_IDEA };
    service.open(share);
    service.remove('a');
    vi.setSystemTime(3000);
    expect(service.open(share).createdAt).toBe(5);
  });
});
