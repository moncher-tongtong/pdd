import { Injectable } from '@nestjs/common';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { IdeaRepository } from '../idea/interfaces/idea-repository.interface.js';
import { ReleaseRepository } from '../release/interfaces/release-repository.interface.js';
import type { Task, TaskKind, Vote } from '../task/entities/task.entity.js';
import { TaskRepository } from '../task/interfaces/task-repository.interface.js';
import { TeamService } from '../team/team.service.js';
import type { RequestRecordResponse } from './interfaces/request-record-response.interface.js';

type Made = Omit<RequestRecordResponse, 'name'> & { member: string };

/** 아이디어를 컨펌할 때부터 배포할 때까지 사람이 결정한 것을 모아요. 에이전트가 스스로 한 일은 넣지 않아요. */
@Injectable()
export class RequestRecordService {
  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly ideaRepository: IdeaRepository,
    private readonly taskRepository: TaskRepository,
    private readonly releaseRepository: ReleaseRepository,
    private readonly teamService: TeamService,
  ) {}

  list(requestId: string): RequestRecordResponse[] {
    this.featureRequestService.find(requestId);
    const idea = this.ideaRepository.findAll().find(({ id }) => id === requestId);
    const made: Made[] = [
      ...(idea?.confirmation ? [{ ...idea.confirmation, deed: '아이디어를 컨펌했어요' }] : []),
      ...this.taskRepository.of(requestId).flatMap(votesIn),
      ...this.releaseRepository.presses(requestId).map((press) => ({ ...press, deed: '배포를 눌렀어요' })),
    ];
    return made
      .toSorted((a, b) => a.createdAt - b.createdAt)
      .map(({ member, ...rest }) => ({ ...rest, name: this.teamService.name(member) }));
  }
}

function votesIn({ kind, ask, state, votes, replaced }: Task): Made[] {
  const told = ({ approve, ...vote }: Vote, outdated?: string): Made => ({
    ...vote,
    deed: DEEDS[kind][approve ? 'approved' : 'returned'],
    question: ask?.question,
    outdated,
  });
  const withdrawn = state === 'withdrawn' ? '그 뒤에 내용이 바뀌어서 취소됐어요.' : undefined;
  return [
    ...replaced.map((vote) => told(vote, '나중에 결정을 바꿨어요.')),
    ...votes.map((vote) => told(vote, withdrawn)),
  ];
}

const DEEDS: Record<TaskKind, Record<'approved' | 'returned', string>> = {
  ask: { approved: '질문에 답했어요', returned: '대화에서 정하기로 했어요' },
  prd: { approved: 'PRD를 확정했어요', returned: 'PRD를 수정해 달라고 했어요' },
  merge: { approved: 'main에 합치기로 했어요', returned: '만든 것을 수정해 달라고 했어요' },
  build: { approved: '구현을 계속하기로 했어요', returned: '구현을 수정해 달라고 했어요' },
  hosting: {
    approved: '서버 구성과 비용을 확정했어요',
    returned: '서버 구성을 수정해 달라고 했어요',
  },
};
