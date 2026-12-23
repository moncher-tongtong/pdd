import { Injectable } from '@nestjs/common';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { TaskService } from '../task/task.service.js';
import type { Notice, NoticeKind } from './entities/notice.entity.js';

/** 무엇을 알릴지 정해요. 언제 어떻게 띄울지는 화면이 정해요. */
@Injectable()
export class NoticeService {
  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatService: RequestChatService,
    private readonly requestPrdService: RequestPrdService,
    private readonly taskService: TaskService,
  ) {}

  list(): Notice[] {
    const tasks = this.taskService
      .list()
      .filter(({ mine }) => mine)
      .map(({ id, requestId, label }): Notice => ({ id, kind: 'task', requestId, label }));
    const talks = this.featureRequestService.list().flatMap(({ id, label }) => {
      const { state, messages } = this.requestChatService.find(id);
      const kinds: NoticeKind[] = [
        ...(state === 'ready' ? (['answered'] as const) : []),
        ...(state === 'stopped' ? (['chat-stopped'] as const) : []),
        ...(this.requestPrdService.find(id).state === 'stopped' ? (['prd-stopped'] as const) : []),
      ];
      return kinds.map((kind): Notice => ({
        id: `${id}-${messages.length}-${kind}`,
        kind,
        requestId: id,
        label,
      }));
    });
    return [...tasks, ...talks];
  }
}
