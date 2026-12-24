import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { INestApplicationContext } from '@nestjs/common';
import { filter, map, merge, throttleTime } from 'rxjs';
import type { Observable } from 'rxjs';
import { acting } from '../account/account.service.js';
import { DirectoryService } from '../directory/directory.service.js';
import { RunningProjects } from '../directory/interfaces/running-projects.interface.js';
import { TOPIC_MILLISECONDS } from '../live/constants/live.constant.js';
import { NoticeService } from '../notice/notice.service.js';
import { byTurn, TaskService } from '../task/task.service.js';
import { WorkService } from '../work/work.service.js';
import type { OverviewChange } from './entities/overview.entity.js';
import type {
  OverviewNotice,
  OverviewNoticesResponse,
  OverviewProject,
  OverviewTasksResponse,
  OverviewWork,
} from './interfaces/overview-response.interface.js';

/** 프로젝트마다 그 프로젝트의 규칙으로 물어서 모아요. */
@Injectable()
export class OverviewService {
  private readonly logger = new Logger(OverviewService.name);

  constructor(
    private readonly directoryService: DirectoryService,
    private readonly runningProjects: RunningProjects,
  ) {}

  /** 이 사람이 들어간 프로젝트에서 바뀐 것과, 프로젝트의 목록이 바뀐 것이에요. */
  changes(person: string): Observable<OverviewChange> {
    return merge(
      this.runningProjects.changes.pipe(
        filter(({ project }) => this.directoryService.isInside(project, person)),
      ),
      this.directoryService.changes.pipe(
        throttleTime(TOPIC_MILLISECONDS, undefined, { leading: true, trailing: true }),
        map((): OverviewChange => ({ topic: 'directory' })),
      ),
    );
  }

  async tasks(workspace: string, person: string): Promise<OverviewTasksResponse> {
    const projects = this.projectsIn(workspace, person);
    const { answers, problem } = await this.gathered(projects, (app) => app.get(TaskService).list());
    const tasks = answers
      .flatMap(({ project, answer }) =>
        answer.map(({ prd: _prd, toSee: _toSee, ...task }) => ({ ...task, project })),
      )
      .toSorted(byTurn);
    const waiting = tasks.filter(({ state }) => state === 'waiting');
    return {
      mine: waiting.filter(({ mine }) => mine),
      others: waiting.filter(({ mine }) => !mine),
      closed: tasks.filter(({ state }) => state !== 'waiting'),
      problem,
    };
  }

  /** 먼저 시작한 것부터 늘어놓고, 차례를 기다리는 것은 그 뒤에 이어요. */
  async works(workspace: string, person: string): Promise<OverviewWork[]> {
    const projects = this.projectsIn(workspace, person);
    const { answers } = await this.gathered(projects, (app) => app.get(WorkService).list());
    return answers
      .flatMap(({ project, answer }) => answer.map((work) => ({ ...work, project })))
      .toSorted((a, b) => (a.startedAt ?? Number.MAX_VALUE) - (b.startedAt ?? Number.MAX_VALUE));
  }

  /** 지난번에 준 `cursor`부터 이번 `cursor` 전까지 생긴 일만 내놓아서, 같은 일이 두 번 오거나 빠지지 않아요. */
  async notices(person: string, after?: number): Promise<OverviewNoticesResponse> {
    const cursor = Date.now() / 1000;
    const since = after ?? cursor;
    const { workspaces } = this.directoryService.find(person);
    const projects = workspaces.flatMap(({ id: workspace, showsProjects, projects }) =>
      projects.map(({ id, name }) => ({ id, name, workspace, showsProjects })),
    );
    const { answers, problem } = await this.gathered(projects, (app) => app.get(NoticeService).find());
    return {
      cursor,
      notices: answers
        .flatMap(({ project: { workspace, showsProjects, ...project }, answer }) =>
          answer.notices.map((notice): OverviewNotice => ({
            ...notice,
            id: [project.id, notice.kind, notice.taskId ?? notice.requestId, notice.at].join('-'),
            project,
            subtitle: showsProjects ? project.name : undefined,
            workspace,
          })),
        )
        .filter(({ at }) => since <= at && at < cursor)
        .toSorted((a, b) => a.at - b.at),
      workspaces: workspaces.map(({ id }) => ({
        id,
        waiting: answers
          .filter(({ project }) => project.workspace === id)
          .reduce((sum, { answer }) => sum + answer.count, 0),
      })),
      problem,
    };
  }

  /** 누가 묻든 답이 같아서 서버가 스스로 묻는 것으로 봐요. 끄려는 사람은 로그인하지 않았을 수 있어요. */
  async workCount(): Promise<number> {
    const { answers } = await this.gathered(this.directoryService.projects(), (app) =>
      acting.exit(() => app.get(WorkService).list()),
    );
    return answers.flatMap(({ answer }) => answer).length;
  }

  /** 이 사람이 그 워크스페이스에서 들어간 프로젝트예요. 있는 줄 몰라야 하는 곳은 없는 곳과 똑같이 답해요. */
  private projectsIn(workspace: string, person: string): OverviewProject[] {
    const known = this.directoryService.find(person).workspaces.find(({ id }) => id === workspace);
    if (!known) throw new NotFoundException('없는 워크스페이스예요.');
    return known.projects.map(({ id, name }) => ({ id, name }));
  }

  /** 하나를 읽지 못해도 나머지는 내놓아요. 빠진 것은 까닭을 로그에 남기고 무엇이 빠졌는지 알려요. */
  private async gathered<Project extends OverviewProject, Answer>(
    projects: Project[],
    question: (app: INestApplicationContext) => Answer,
  ): Promise<{ answers: { project: Project; answer: Answer }[]; problem?: string }> {
    const settled = await Promise.allSettled(
      projects.map(({ id }) => this.runningProjects.ask(id, question)),
    );
    const answers: { project: Project; answer: Answer }[] = [];
    const missed: string[] = [];
    for (const [index, result] of settled.entries()) {
      const project = projects[index];
      if (result.status === 'fulfilled') {
        answers.push({ project, answer: result.value });
      } else {
        this.logger.error(`프로젝트를 읽지 못했어요: ${project.name}`, (result.reason as Error).stack);
        missed.push(project.name);
      }
    }
    return {
      answers,
      problem: missed.length ? `읽지 못한 프로젝트가 있어요: ${missed.join(', ')}` : undefined,
    };
  }
}
