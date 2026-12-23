import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import type { RequestChatResponse } from '../request-chat/interfaces/request-chat-response.interface.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import type { PrdState } from '../request-prd/entities/request-prd.entity.js';
import type { TaskResponse } from '../task/interfaces/task-response.interface.js';
import { TaskService } from '../task/task.service.js';
import { NoticeService } from './notice.service.js';

/** 요청 하나에 대화와 PRD, 결정이 이런 상태일 때 알릴 것이에요. */
function told({
  chat = { state: 'new', messages: [], writingPrd: false },
  prd = 'new',
  tasks = [],
}: {
  chat?: RequestChatResponse;
  prd?: PrdState;
  tasks?: Partial<TaskResponse>[];
}): [id: string, kind: string][] {
  const stub = <Service>(service: object): Service => service as Service;
  return new NoticeService(
    stub<FeatureRequestService>({ list: () => [{ id: 'a', label: '공유' }] }),
    stub<RequestChatService>({ find: () => chat }),
    stub<RequestPrdService>({ find: () => ({ state: prd, left: [] }) }),
    stub<TaskService>({ list: () => tasks }),
  )
    .list()
    .map(({ id, kind }) => [id, kind]);
}
const said = (state: RequestChatResponse['state'], count: number): RequestChatResponse => ({
  state,
  writingPrd: false,
  messages: Array.from({ length: count }, () => ({ author: 'agent', text: '네' })),
});

describe('알릴 일', () => {
  it('내가 결정할 것만 알려요', () => {
    const tasks = [
      { id: 'mine', requestId: 'a', mine: true },
      { id: 'other', requestId: 'a', mine: false },
    ];
    expect(told({ tasks })).toEqual([['mine', 'task']]);
  });

  it('AI가 답을 마치면 답마다 다른 이름으로 알려요. 쓰는 동안에는 알리지 않아요', () => {
    expect(told({ chat: said('replying', 2) })).toEqual([]);
    expect(told({ chat: said('ready', 2) })).toEqual([['a-2-answered', 'answered']]);
    expect(told({ chat: said('ready', 4) })).toEqual([['a-4-answered', 'answered']]);
  });

  it('AI가 멈추면 사람이 다시 시켜야 해서 알려요', () => {
    expect(told({ chat: said('stopped', 1) })).toEqual([['a-1-chat-stopped', 'chat-stopped']]);
    expect(told({ chat: said('ready', 2), prd: 'stopped' })).toContainEqual([
      'a-2-prd-stopped',
      'prd-stopped',
    ]);
  });
});
