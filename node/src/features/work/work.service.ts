import { ConflictException, Injectable } from '@nestjs/common';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { IdeaService } from '../idea/idea.service.js';
import { ReleaseService } from '../release/release.service.js';
import { RequestBuildService } from '../request-build/request-build.service.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { WORK_KINDS, WORK_LABELS } from './constants/work.constant.js';
import type { Work } from './entities/work.entity.js';

/** 하고 있는 일이 있으면 무엇인지 알리며 던져요. `named`가 아니면 안에 있는 아이디어와 요청의 이름은 알리지 않아요. */
export function assertIdle(works: Work[], then: string, named: boolean): void {
  if (!works.length) return;
  const told = works.map(({ label, doing }) => (named ? `${label}(${doing})` : doing));
  throw new ConflictException(
    `진행 중인 작업을 마치거나 취소한 뒤에 ${then} 진행 중인 작업: ${[...new Set(told)].join(', ')}`,
  );
}

@Injectable()
export class WorkService {
  constructor(
    private readonly ideaService: IdeaService,
    private readonly featureRequestService: FeatureRequestService,
    private readonly requestChatService: RequestChatService,
    private readonly requestBuildService: RequestBuildService,
    private readonly releaseService: ReleaseService,
  ) {}

  list(): Work[] {
    const summaries = this.ideaService
      .list()
      .flatMap(({ id, label, summarizingSince: startedAt }): Omit<Work, 'doing'>[] =>
        startedAt ? [{ kind: 'summary', id, label, startedAt }] : [],
      );
    const requests = this.featureRequestService.list().flatMap(({ id, label }): Omit<Work, 'doing'>[] => {
      const { replyingSince, writingPrdSince } = this.requestChatService.find(id);
      const { state, startedAt } = this.requestBuildService.find(id);
      const building = WORK_KINDS.find((kind) => kind === state);
      return [
        ...(replyingSince ? [{ kind: 'reply', id, label, startedAt: replyingSince } as const] : []),
        ...(writingPrdSince ? [{ kind: 'prd', id, label, startedAt: writingPrdSince } as const] : []),
        ...(building ? [{ kind: building, id, label, startedAt }] : []),
      ];
    });
    const release = this.releaseService.deploying();
    const works: Omit<Work, 'doing'>[] = [...summaries, ...requests];
    if (release) {
      const { requestId: id, name: label, since: startedAt } = release;
      works.push({ kind: 'release', id, label, startedAt });
    }
    return works.map((work) => ({ ...work, doing: WORK_LABELS[work.kind] }));
  }
}
