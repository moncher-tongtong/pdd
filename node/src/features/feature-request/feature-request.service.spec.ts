import { split, view } from '../../../test/base.js';
import type { ProductMapService } from '../product-map/product-map.service.js';
import type { FeatureProposal, FeatureRequest } from './entities/feature-request.entity.js';
import { FeatureRequestService } from './feature-request.service.js';
import type { AppWorkspace } from './interfaces/app-workspace.interface.js';
import { FeatureRequestRepository } from './interfaces/feature-request-repository.interface.js';

const PROPOSAL: FeatureProposal = {
  product: 'film',
  label: '공유',
  can: '사용자가 사진을 공유할 수 있어요.',
  hypothesis: '그래서 사용자가 친구를 부를 거예요.',
  rules: ['사진이 없으면 공유할 수 없어요.'],
};

class FakeRepository extends FeatureRequestRepository {
  readonly saved = new Map<string, FeatureRequest>();
  save(request: FeatureRequest): void {
    this.saved.set(request.id, request);
  }
  findAll(): FeatureRequest[] {
    return [...this.saved.values()];
  }
  remove(id: string): void {
    this.saved.delete(id);
  }
}

/** 단계마다 불린 순서를 적어 두고, 고쳐 끼우지 않은 단계는 모두 잘 끝나는 작업실이에요. */
function made(steps: Partial<AppWorkspace> = {}) {
  const calls: string[] = [];
  const all: Partial<AppWorkspace> = {
    implement: async () => ({}),
    check: async () => ({}),
    inspect: async () => ({ verdicts: [{ passed: true, note: '막혀요' }] }),
    survey: async () => split(),
    deploy: async () => ({ behind: false }),
    close: async () => {},
    ...steps,
  };
  const workspace = Object.fromEntries(
    Object.entries(all).map(([name, step]) => [
      name,
      (...args: unknown[]) => {
        calls.push(name);
        return (step as (...args: unknown[]) => unknown)(...args);
      },
    ]),
  ) as unknown as AppWorkspace;
  const repository = new FakeRepository();
  const maps = {
    charted: () => ({ problems: [], map: view() }),
    chartOf: () => ({
      problems: [],
      map: view((m) => m.features.push({ ...m.features[0], id: 'share', label: '공유' })),
    }),
  } as unknown as ProductMapService;
  return { service: new FeatureRequestService(repository, workspace, maps), repository, calls };
}

const settled = (service: FeatureRequestService, id: string): Promise<FeatureRequest> =>
  vi.waitFor(() => {
    const request = service.list().find((found) => found.id === id)!;
    expect(['queued', 'running']).not.toContain(request.status);
    return request;
  });

describe('기능 요청', () => {
  it('QA까지 마치면 맵에서 바뀐 것을 붙여 승인을 기다리고, 승인해야 배포해요', async () => {
    const { service, calls } = made();
    const { id } = service.propose(PROPOSAL);
    const waiting = await settled(service, id);
    expect(waiting).toMatchObject({ step: 'approve', status: 'waiting' });
    expect(waiting.changes).toEqual([{ kind: 'feature', sign: 'added', label: '공유' }]);
    expect(calls).toEqual(['implement', 'check', 'inspect', 'survey']);

    service.approve(id);
    expect(await settled(service, id)).toMatchObject({ step: 'deploy', status: 'done' });
    expect(calls.slice(4)).toEqual(['deploy', 'close']);
  });

  it('QA에서 걸리면 까닭을 붙여 다시 구현하고 되풀이되면 멈춰요', async () => {
    const heard: (string | undefined)[] = [];
    const { service } = made({
      implement: async ({ feedback }) => {
        heard.push(feedback);
        return {};
      },
      check: async () => ({ problem: '테스트가 깨졌어요' }),
    });
    const { id } = service.propose(PROPOSAL);
    expect(await settled(service, id)).toMatchObject({ status: 'failed', reason: '테스트가 깨졌어요' });
    expect(heard).toEqual([undefined, '테스트가 깨졌어요', '테스트가 깨졌어요']);
  });

  it('에이전트가 물으면 멈추고 사람의 답을 다음 구현에 넘겨요', async () => {
    const heard: (string | undefined)[] = [];
    const { service } = made({
      implement: async ({ feedback }) => {
        heard.push(feedback);
        return feedback ? {} : { question: '어디로 공유할까요?' };
      },
    });
    const { id } = service.propose(PROPOSAL);
    expect(await settled(service, id)).toMatchObject({ status: 'failed', reason: '어디로 공유할까요?' });
    service.revise(id, '메시지로요');
    expect(await settled(service, id)).toMatchObject({ step: 'approve', status: 'waiting' });
    expect(heard).toEqual([undefined, '메시지로요']);
  });

  it('다시 구현하면 지난번에 확인한 결과를 보여 주지 않아요', async () => {
    let checks = 0;
    const { service } = made({
      check: async () => {
        checks += 1;
        if (checks > 1) throw new Error('멈췄어요');
        return {};
      },
    });
    const { id } = service.propose(PROPOSAL);
    expect((await settled(service, id)).verdicts).toHaveLength(1);
    service.revise(id, '더 크게요');
    const { status, verdicts, changes } = await settled(service, id);
    expect({ status, verdicts, changes }).toEqual({
      status: 'failed',
      verdicts: undefined,
      changes: undefined,
    });
  });

  it('확인한 뒤 main이 바뀌었으면 배포하지 않고 QA와 승인을 다시 받아요', async () => {
    let behind = true;
    const { service, calls } = made({
      deploy: async () => {
        const result = { behind };
        behind = false;
        return result;
      },
    });
    const { id } = service.propose(PROPOSAL);
    await settled(service, id);
    service.approve(id);
    expect(await settled(service, id)).toMatchObject({ step: 'approve', status: 'waiting' });
    expect(calls.slice(4)).toEqual(['deploy', 'implement', 'check', 'inspect', 'survey']);
  });

  it('승인을 기다리는 요청만 승인할 수 있어요', async () => {
    const { service, calls } = made({
      implement: async () => {
        throw new Error('main이 없어요');
      },
    });
    const { id } = service.propose(PROPOSAL);
    expect(await settled(service, id)).toMatchObject({ status: 'failed', reason: 'main이 없어요' });
    expect(() => service.approve(id)).toThrow('지금은 할 수 없는 일이에요');
    expect(calls).not.toContain('deploy');
  });

  it('한 번에 하나만 돌고, 도는 것을 지우면 멈춘 뒤 다음 것을 돌려요', async () => {
    const { service, repository, calls } = made({
      implement: ({ label }, signal) =>
        label === '공유'
          ? new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('멈췄어요'))))
          : Promise.resolve({}),
    });
    const first = service.propose(PROPOSAL);
    const second = service.propose({ ...PROPOSAL, label: '인쇄' });
    expect(calls).toEqual(['implement']);
    await service.discard(first.id);
    expect(repository.saved.has(first.id)).toBe(false);
    expect(await settled(service, second.id)).toMatchObject({ status: 'waiting' });
  });

  it('서버가 꺼질 때 돌던 요청은 멈춘 것으로 두고 기다리던 요청은 이어 가요', async () => {
    const { service, repository } = made();
    const old = { ...PROPOSAL, createdAt: 1, reworks: 0 };
    repository.save({ ...old, id: 'a', step: 'deploy', status: 'running' });
    repository.save({ ...old, id: 'b', step: 'check', status: 'queued' });
    service.resume();
    expect(await settled(service, 'a')).toMatchObject({ step: 'deploy', status: 'failed' });
    expect(await settled(service, 'b')).toMatchObject({ step: 'approve', status: 'waiting' });
  });

  it('맵에 없는 제품과 빈칸은 받지 않아요', () => {
    const { service } = made();
    expect(service.errors(PROPOSAL)).toEqual([]);
    expect(service.errors({ ...PROPOSAL, product: 'none' })).toEqual([
      '$.product: 맵에 없는 제품이에요 (none)',
    ]);
    expect(service.errors({ ...PROPOSAL, rules: [] })).toHaveLength(1);
  });
});
