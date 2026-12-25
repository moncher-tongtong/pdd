import type { FeatureRequestService } from '../feature-request/feature-request.service.js';
import type { IdeaService } from '../idea/idea.service.js';
import type { ReleaseService } from '../release/release.service.js';
import type { RequestBuildService } from '../request-build/request-build.service.js';
import type { RequestChatService } from '../request-chat/request-chat.service.js';
import { WorkService } from './work.service.js';

const stub = <Service>(service: object): Service => service as Service;

/** 요청마다 대화와 구현이 이런 상태일 때 돌고 있는 일이에요. */
function working(
  chat: object,
  build: object,
  { ideas = [], release }: { ideas?: object[]; release?: object } = {},
): [kind: string, startedAt?: number][] {
  return new WorkService(
    stub<IdeaService>({ list: () => ideas }),
    stub<FeatureRequestService>({ list: () => [{ id: 'a', label: '공유' }] }),
    stub<RequestChatService>({ find: () => chat }),
    stub<RequestBuildService>({ find: () => build }),
    stub<ReleaseService>({ deploying: () => release }),
  )
    .list()
    .map(({ kind, startedAt }) => [kind, startedAt]);
}

describe('진행 중인 작업', () => {
  it('사람을 기다리거나 끝난 일은 넣지 않아요', () => {
    for (const state of ['none', 'ready', 'built', 'merged', 'stopped']) {
      expect(working({}, { state }, { ideas: [{ id: 'b', label: '저장' }] })).toEqual([]);
    }
  });

  it('정리와 답, 옮겨 적기와 구현, 배포를 시작한 때와 함께 모아요', () => {
    expect(
      working(
        { replyingSince: 2 },
        { state: 'merging', startedAt: 3 },
        {
          ideas: [{ id: 'b', summarizingSince: 1 }],
          release: { requestId: 'c', name: '서버', since: 4 },
        },
      ),
    ).toEqual([
      ['summary', 1],
      ['reply', 2],
      ['merging', 3],
      ['release', 4],
    ]);
    expect(working({ writingPrdSince: 4 }, { state: 'queued' })).toEqual([
      ['prd', 4],
      ['queued', undefined],
    ]);
    expect(working({}, { state: 'canceling' })).toEqual([['canceling', undefined]]);
  });
});
