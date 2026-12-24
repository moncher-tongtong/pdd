import { Injectable } from '@nestjs/common';
import { filter, map, merge, throttleTime } from 'rxjs';
import type { Observable } from 'rxjs';
import { acting } from '../account/account.service.js';
import { DirectoryService } from '../directory/directory.service.js';
import { RunningProjects } from '../directory/interfaces/running-projects.interface.js';
import { TOPIC_MILLISECONDS } from '../live/constants/live.constant.js';
import { WorkService } from '../work/work.service.js';
import type { OverviewChange } from './entities/overview.entity.js';

/** 프로젝트마다 그 프로젝트의 규칙으로 물어서 모아요. */
@Injectable()
export class OverviewService {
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

  /** 누가 묻든 답이 같아서 서버가 스스로 묻는 것으로 봐요. 끄려는 사람은 로그인하지 않았을 수 있어요. */
  async workCount(): Promise<number> {
    const works = this.directoryService
      .projects()
      .map(({ id }) => this.runningProjects.ask(id, (app) => acting.exit(() => app.get(WorkService).list())));
    return (await Promise.all(works)).flat().length;
  }
}
