import { ConflictException, Injectable, Logger } from '@nestjs/common';
import type { INestApplicationContext } from '@nestjs/common';
import { DirectoryService } from '../directory/directory.service.js';
import { RunningProjects } from '../directory/interfaces/running-projects.interface.js';
import type { Work } from '../work/entities/work.entity.js';
import { WorkService } from '../work/work.service.js';

/** 프로젝트를 보관하고 그 앱을 닫아요. 되살리는 것은 닫을 앱이 없어서 `DirectoryService`가 해요. */
@Injectable()
export class ArchiveService {
  private readonly logger = new Logger(ArchiveService.name);

  constructor(
    private readonly directoryService: DirectoryService,
    private readonly runningProjects: RunningProjects,
  ) {}

  async archive(id: string, person: string): Promise<void> {
    const { project, standing } = this.directoryService.managed(id, person);
    await this.runningProjects.askWhenIdle(id, (app) => {
      const works = this.worksIn(app, project.name);
      if (works.length) {
        // 들어가지 않은 관리자에게는 안에 있는 아이디어와 요청의 이름을 알리지 않아요.
        const told = works.map(({ label, doing }) => (standing.project ? `${label}(${doing})` : doing));
        throw new ConflictException(
          `하고 있는 일을 마치거나 취소한 뒤에 보관해요. ${[...new Set(told)].join(', ')}`,
        );
      }
      // 여기서 바로 적어야, 일이 없는 것을 본 뒤에 새로 시작하는 일이 없어요.
      this.directoryService.archive(id, person);
    });
    await this.runningProjects.close(id);
  }

  /** 데이터가 깨진 프로젝트도 치울 수 있게, 읽지 못하면 없는 것으로 봐요. 그런 프로젝트에서는 일이 이어지지도 못해요. */
  private worksIn(app: INestApplicationContext, name: string): Work[] {
    try {
      return app.get(WorkService).list();
    } catch (error) {
      this.logger.error(`보관할 프로젝트의 일을 읽지 못했어요: ${name}`, (error as Error).stack);
      return [];
    }
  }
}
