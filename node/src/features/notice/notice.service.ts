import { BadRequestException, Injectable } from '@nestjs/common';
import { Place } from '../../place.js';
import { actor } from '../account/account.service.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ReleaseService } from '../release/release.service.js';
import { RequestChatRepository } from '../request-chat/interfaces/request-chat-repository.interface.js';
import { RequestChatService } from '../request-chat/request-chat.service.js';
import { RequestPrdService } from '../request-prd/request-prd.service.js';
import { TaskService, turnedAt } from '../task/task.service.js';
import { heldBy, TeamService } from '../team/team.service.js';
import { NOTICE_BODIES } from './constants/notice.constant.js';
import type { Notice, NoticeKind, Waiting } from './entities/notice.entity.js';
import { MuteRepository } from './interfaces/mute-repository.interface.js';

/** 누구에게 무엇을 알릴지 정해요. 어느 것이 새것인지는 모든 프로젝트의 것을 모으는 `overview`가 정해요. */
@Injectable()
export class NoticeService {
  constructor(
    private readonly featureRequestService: FeatureRequestService,
    private readonly releaseService: ReleaseService,
    private readonly requestChatRepository: RequestChatRepository,
    private readonly requestChatService: RequestChatService,
    private readonly requestPrdService: RequestPrdService,
    private readonly taskService: TaskService,
    private readonly teamService: TeamService,
    private readonly muteRepository: MuteRepository,
    private readonly place: Place,
  ) {}

  /**
   * 알림을 끄면 알릴 것만 없고, 내가 결정할 차례인 것은 그대로 세요.
   *
   * 화면이 오래된 `cursor`로 물어도 프로젝트에 들어오거나 알림을 다시 켜기 전의 일은 알리지 않아요.
   */
  find(): Waiting {
    const tasks = this.taskService.list().filter(({ mine }) => mine);
    if (this.muteRepository.has(this.place.id, actor())) return { count: tasks.length, notices: [] };
    const turns = tasks.map((task): Notice => ({
      kind: 'task',
      requestId: task.requestId,
      taskId: task.id,
      title: task.label,
      body: NOTICE_BODIES.task,
      at: turnedAt(task, actor()),
    }));
    const unmutedAt = this.muteRepository.removedAt(this.place.id, actor()) ?? 0;
    const since = Math.max(this.teamService.joinedAt(), unmutedAt);
    const notices = [...turns, ...this.talks(), ...this.releases()].filter(({ at }) => at >= since);
    return { count: tasks.length, notices };
  }

  mute(form: unknown): void {
    const { muted } = (form ?? {}) as { muted?: unknown };
    if (typeof muted !== 'boolean') throw new BadRequestException('알림을 끌지 정해야 해요.');
    if (muted) this.muteRepository.add(this.place.id, actor());
    else this.muteRepository.remove(this.place.id, actor());
  }

  /** 기능이 여럿이어도 배포마다 한 번만 알려요. */
  private releases(): Notice[] {
    const team = this.teamService.find();
    const isMine = (id: string): boolean =>
      heldBy(this.featureRequestService.find(id).participants, team).includes(team.me);
    return this.releaseService.ends().flatMap(({ version, problem, at, requests }): Notice[] => {
      const requestId = requests.find(isMine);
      const kind = problem ? 'release-stopped' : 'released';
      return requestId ? [{ kind, requestId, title: `버전 ${version}`, body: NOTICE_BODIES[kind], at }] : [];
    });
  }

  /** 내가 참여한 요청에서 에이전트가 답을 마쳤거나, 답이나 PRD를 마치지 못하고 멈춘 것이에요. */
  private talks(): Notice[] {
    const team = this.teamService.find();
    return this.featureRequestService
      .list()
      .filter(({ participants }) => heldBy(participants, team).includes(team.me))
      .flatMap(({ id, label }) => {
        const ended: [kind: NoticeKind, at: number | undefined][] = [
          ['answered', this.requestChatRepository.answeredAt(id)],
          ['chat-stopped', this.requestChatService.stoppedAt(id)],
          ['prd-stopped', this.requestPrdService.stoppedAt(id)],
        ];
        return ended.flatMap(([kind, at]): Notice[] =>
          at ? [{ kind, requestId: id, title: label, body: NOTICE_BODIES[kind], at }] : [],
        );
      });
  }
}
