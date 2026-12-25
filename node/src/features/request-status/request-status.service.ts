import { Injectable } from '@nestjs/common';
import { Place } from '../../place.js';
import type { FeatureRequest } from '../feature-request/entities/feature-request.entity.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { FeatureSwitchService } from '../feature-switch/feature-switch.service.js';
import type { RequestRelease } from '../release/interfaces/release-response.interface.js';
import { ReleaseService } from '../release/release.service.js';
import type { RequestBuildResponse } from '../request-build/interfaces/request-build-response.interface.js';
import { RequestBuildService } from '../request-build/request-build.service.js';
import type { RequestChatResponse } from '../request-chat/interfaces/request-chat-response.interface.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { RequestDeployService } from '../request-deploy/request-deploy.service.js';
import type { RequestPrdResponse } from '../request-prd/interfaces/request-prd-response.interface.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { TaskService } from '../task/task.service.js';
import type { TeamResponse } from '../team/interfaces/team-response.interface.js';
import { nameOf, notAuthor, TeamService } from '../team/team.service.js';
import { GROUP_LABELS, GROUPS, PHASE_LABELS } from './constants/request-status.constant.js';
import type { Group, Phase } from './entities/request-status.entity.js';
import type {
  RequestStatusResponse,
  StatusAction,
  StatusGroup,
  StatusNote,
} from './interfaces/request-status-response.interface.js';

const GROUP: Record<Phase, Group> = {
  drafting: 'drafting',
  deciding: 'deciding',
  ready: 'making',
  queued: 'making',
  building: 'making',
  checking: 'making',
  asking: 'making',
  canceling: 'making',
  stopped: 'making',
  built: 'review',
  merging: 'review',
  merged: 'merged',
};

/** 대화와 PRD, 확정, 구현에 흩어진 상태를 요청 하나의 모습으로 모아요. */
@Injectable()
export class RequestStatusService {
  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly releaseService: ReleaseService,
    private readonly requestBuildService: RequestBuildService,
    private readonly requestChatService: RequestChatService,
    private readonly requestDeployService: RequestDeployService,
    private readonly requestPrdService: RequestPrdService,
    private readonly taskService: TaskService,
    private readonly teamService: TeamService,
    private readonly place: Place,
    private readonly featureSwitchService: FeatureSwitchService,
  ) {}

  /** 묶음의 차례대로 돌려주고, 비어 있는 묶음은 빼요. 묶음 안에서는 나중에 시작한 것부터예요. */
  groups(): StatusGroup[] {
    const team = this.teamService.find();
    const releases = this.releaseService.requests();
    const groups = new Map<Group, RequestStatusResponse[]>(GROUPS.map((group) => [group, []]));
    for (const request of this.featureRequestService.list()) {
      const build = this.requestBuildService.find(request.id);
      const phase = this.phase(request.id, build);
      const group = build.cancelingMerge ? GROUP.merging : GROUP[phase];
      groups
        .get(group)!
        .push(
          this.told(request, team, phase, build, phase === 'merged' ? releases.get(request.id) : undefined),
        );
    }
    return [...groups]
      .filter(([, requests]) => requests.length)
      .map(([group, requests]) => ({ label: GROUP_LABELS[group], requests }));
  }

  private told(
    request: FeatureRequest,
    team: TeamResponse,
    phase: Phase,
    build: RequestBuildResponse,
    release: RequestRelease | undefined,
  ): RequestStatusResponse {
    const { id, author, participants } = request;
    const prd = this.requestPrdService.find(id);
    return {
      ...request,
      author: nameOf(author, team),
      participants: participants.map((member) => nameOf(member, team)),
      mine: author === team.me,
      joined: participants.includes(team.me),
      phase,
      phaseLabel: PHASE_LABELS[phase],
      note:
        working(phase, this.requestChatService.find(id)) ?? releasing(release) ?? noteOn(phase, build, prd),
      actions: this.actions(request, team, phase, build, prd, release),
    };
  }

  private phase(id: string, { state }: RequestBuildResponse): Phase {
    if (state !== 'none') return state;
    return this.taskService.prdStage(id) === 'deciding' ? 'deciding' : 'drafting';
  }

  private actions(
    { id, direct, author, participants }: FeatureRequest,
    team: TeamResponse,
    phase: Phase,
    build: RequestBuildResponse,
    prd: RequestPrdResponse,
    release: RequestRelease | undefined,
  ): StatusAction[] {
    const { me } = team;
    const joining = direct && author !== me && isUnsettled(phase);
    const { locked } = build;
    const blocked = locked ?? this.featureSwitchService.blocked('build', this.place.organization);
    return [
      ...(phase === 'ready' || phase === 'stopped' ? [{ kind: 'build', blocked } as const] : []),
      ...(phase === 'built' ? [{ kind: 'merge', blocked } as const] : []),
      ...(release?.offered ? [{ kind: 'release', blocked: release.blocked } as const] : []),
      ...(release?.queued ? [{ kind: 'withdraw', blocked: release.blocked } as const] : []),
      ...(build.cancelable ? [{ kind: 'cancel', blocked: locked } as const] : []),
      ...(prd.state === 'stopped' ? [{ kind: 'rewrite' } as const] : []),
      ...(joining ? [{ kind: participants.includes(me) ? 'leave' : 'join' } as const] : []),
      ...(prd.prd ? [{ kind: 'edit', blocked: prd.locked } as const] : []),
      { kind: 'deploy', blocked: this.requestDeployService.find(id).blocked },
      { kind: 'remove', blocked: notAuthor(author, team, 'PRD를 지울') ?? build.kept },
    ];
  }
}

const isUnsettled = (phase: Phase): boolean => phase === 'drafting' || phase === 'deciding';

function working(
  phase: Phase,
  { replyingSince, writingPrdSince, state, problem }: RequestChatResponse,
): StatusNote | undefined {
  if (replyingSince) return { tone: 'busy', text: 'AI가 답하고 있어요.', since: replyingSince };
  if (writingPrdSince)
    return { tone: 'busy', text: 'AI가 대화를 PRD에 반영하고 있어요.', since: writingPrdSince };
  return isUnsettled(phase) && state !== 'ready'
    ? { tone: 'stuck', text: problem ?? 'AI의 답변이 중간에 끊겼어요.' }
    : undefined;
}

function releasing(release: RequestRelease | undefined): StatusNote | undefined {
  if (!release?.text) return undefined;
  const { text, stuck, since } = release;
  return { tone: stuck ? 'stuck' : since ? 'busy' : 'waiting', text, since: stuck ? undefined : since };
}

function noteOn(
  phase: Phase,
  { doing, startedAt, problem, held }: RequestBuildResponse,
  prd: RequestPrdResponse,
): StatusNote | undefined {
  if (doing) return { tone: 'busy', text: doing.text, since: startedAt };
  if (problem) return { tone: phase === 'asking' ? 'waiting' : 'stuck', text: problem };
  if (isUnsettled(phase) && prd.problem) return { tone: 'stuck', text: prd.problem };
  if (phase === 'drafting')
    return { tone: 'waiting', text: `정할 것이 ${prd.left.length + prd.waiting.length}개 남았어요.` };
  if (phase === 'deciding') return { tone: 'waiting', text: '참여자의 확정을 기다리고 있어요.' };
  return held ? { tone: 'waiting', text: held } : undefined;
}
