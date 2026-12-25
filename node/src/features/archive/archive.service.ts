import { Injectable, Logger } from '@nestjs/common';
import type { INestApplicationContext } from '@nestjs/common';
import { DirectoryService } from '../directory/directory.service.js';
import { RunningProjects } from '../directory/interfaces/running-projects.interface.js';
import type { Work } from '../work/entities/work.entity.js';
import { assertIdle, WorkService } from '../work/work.service.js';

/** 프로젝트를 보관하고 그 앱을 닫아요. 되살리는 것은 닫을 앱이 없어서 `DirectoryService`가 해요. */
@Injectable()
export class ArchiveService {
  private readonly logger = new Logger(ArchiveService.name);

  constructor(
    private readonly directoryService: DirectoryService,
    private readonly runningProjects: RunningProjects,
  ) {}

  async archive(id: string, person: string): Promise<void> {
    const { standing } = this.directoryService.managed(id, person);
    await this.runningProjects.askWhenIdle(id, (app) => {
      assertIdle(this.worksIn(app, id), '보관해 주세요.', standing.project !== undefined);
      // 여기서 바로 적어야, 일이 없는 것을 본 뒤에 새로 시작하는 일이 없어요.
      this.directoryService.archive(id, person);
    });
    await this.runningProjects.close(id);
  }

  /** 데이터가 깨진 프로젝트도 치울 수 있게, 읽지 못하면 없는 것으로 봐요. 그런 프로젝트에서는 일이 이어지지도 못해요. */
  private worksIn(app: INestApplicationContext, project: string): Work[] {
    try {
      return app.get(WorkService).list();
    } catch (error) {
      this.logger.error(
        `보관할 프로젝트의 진행 중인 작업을 읽지 못했어요: ${project}`,
        (error as Error).stack,
      );
      return [];
    }
  }
}
