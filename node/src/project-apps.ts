import type { ServerResponse } from 'node:http';
import { setTimeout } from 'node:timers/promises';
import { Injectable } from '@nestjs/common';
import type { INestApplicationContext, OnModuleDestroy } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Handler } from 'express';
import { Subject } from 'rxjs';
import type { Subscription } from 'rxjs';
import { appAt } from './app.module.js';
import { AccountService, acting } from './features/account/account.service.js';
import { CodeStructureService } from './features/code-structure/code-structure.service.js';
import { DirectoryService } from './features/directory/directory.service.js';
import { RunningProjects } from './features/directory/interfaces/running-projects.interface.js';
import type { ProjectChange } from './features/directory/interfaces/running-projects.interface.js';
import { LiveService } from './features/live/live.service.js';
import { SharedDatabase } from './infrastructure/sqlite/shared-database.js';
import type { Place } from './place.js';
import { isLocal } from './utils/loopback.util.js';

interface Running {
  app: NestExpressApplication;
  /** 아직 답하고 있는 것이에요. 닫을 때 이어서 알리던 화면까지 함께 끊어요. */
  answering: Set<ServerResponse>;
  /** 이 프로젝트에서 바뀐 것을 `changes`로 옮기는 일이에요. */
  telling: Subscription;
  isScanned: boolean;
}

/** 받은 요청을 마쳤는지 다시 볼 때까지예요. */
const IDLE_MILLISECONDS = 10;

/** 프로젝트마다 앱을 하나씩 띄우고, 그 프로젝트를 부른 것을 넘겨요. */
@Injectable()
export class ProjectApps extends RunningProjects implements OnModuleDestroy {
  readonly changes = new Subject<ProjectChange>();

  /** 스캐너가 구조를 보낼 주소예요. 알려 주지 않으면 스캐너를 띄우지 않아요. */
  url?: string;

  private readonly running = new Map<string, { folder: string; starting: Promise<Running> }>();

  constructor(
    private readonly database: SharedDatabase,
    private readonly accountService: AccountService,
    private readonly directoryService: DirectoryService,
  ) {
    super();
  }

  /** 맡은 프로젝트를 모두 띄워요. 서버가 꺼질 때 하던 일을 아무도 열지 않아도 마무리해요. */
  async openAll(): Promise<void> {
    await Promise.all(
      this.directoryService.projects().map(({ id }) => this.opened(this.directoryService.place(id)!)),
    );
  }

  async ask<Answer>(project: string, question: (app: INestApplicationContext) => Answer): Promise<Answer> {
    const { app } = await this.opened(this.directoryService.place(project)!);
    return question(app);
  }

  async askWhenIdle<Answer>(
    project: string,
    question: (app: INestApplicationContext) => Answer,
  ): Promise<Answer> {
    const { app, answering } = await this.opened(this.directoryService.place(project)!);
    // 머리글은 하던 일을 마쳐야 나가요. 이어서 알리는 응답만 머리글을 먼저 보내요.
    while ([...answering].some(({ headersSent }) => !headersSent)) await setTimeout(IDLE_MILLISECONDS);
    return question(app);
  }

  /** 처음 부를 때 띄우고, 앱 저장소를 옮겼으면 옮긴 자리에서 다시 띄워요. 띄우지 못하면 다음에 부를 때 다시 해요. */
  opened(place: Place): Promise<Running> {
    const kept = this.running.get(place.id);
    if (kept?.folder === place.folder) return kept.starting;
    // 부른 사람의 요청 안에서 띄워도, 서버가 스스로 하는 일은 그 사람이 한 것이 되지 않게 해요.
    const starting = acting.exit(async () => {
      if (kept) await closed(await kept.starting);
      return this.start(place);
    });
    this.running.set(place.id, { folder: place.folder, starting });
    starting.catch(() => this.running.delete(place.id));
    return starting;
  }

  /**
   * `/projects/:id` 아래를 그 프로젝트의 앱에 넘겨요.
   *
   * 이 컴퓨터에서 부른 것은 볼 수 없는 사람이어도 까닭과 함께 넘겨요. 로그인하지 않는 스캐너가 구조를 보낼 수 있어야 해요.
   */
  readonly handle: Handler = async (request, response, next) => {
    const id = request.params.id as string;
    const member = this.accountService.callerOf(request);
    const refused = this.directoryService.refusal(id, member);
    const place = this.directoryService.place(id);
    if (refused && !(place && isLocal(request))) {
      response.status(refused.getStatus()).json(refused.getResponse());
      return;
    }
    const running = await this.opened(place!);
    // 앱이 뜨는 사이에 보관했으면 그 앱은 닫히고 있어서, 보관했다고 답하게 해요.
    if (!this.directoryService.place(id)) return this.handle(request, response, next);
    if (!refused) this.scan(id, running);
    running.answering.add(response);
    response.once('close', () => running.answering.delete(response));
    const app = running.app.getHttpAdapter().getInstance() as Handler;
    acting.run({ member, refused }, () => app(request, response, next));
  };

  async close(project: string): Promise<void> {
    const { starting } = this.running.get(project)!;
    // 닫는 사이에 되살려서 부르면 새로 띄워요.
    this.running.delete(project);
    await closed(await starting);
  }

  async onModuleDestroy(): Promise<void> {
    // 닫는 동안 알리면 받는 쪽이 이미 닫은 저장소를 다시 열어요.
    this.changes.complete();
    await Promise.all([...this.running.values()].map(async ({ starting }) => closed(await starting)));
  }

  private async start(place: Place): Promise<Running> {
    const app = await NestFactory.create<NestExpressApplication>(
      appAt(place, this.database, this.accountService),
      // 글은 바깥에서 이미 읽었고, 한 프로젝트를 띄우지 못해도 서버는 꺼지지 않아요.
      { bodyParser: false, abortOnError: false },
    );
    await app.init();
    const telling = app
      .get(LiveService)
      .topics.subscribe((topic) => this.changes.next({ project: place.id, topic }));
    return { app, answering: new Set(), telling, isScanned: false };
  }

  /** 아무도 보지 않는 프로젝트의 코드는 읽지 않게, 들어온 사람이 처음 부를 때 띄워요. */
  private scan(id: string, running: Running): void {
    if (running.isScanned || !this.url) return;
    running.isScanned = true;
    void acting.exit(() => running.app.get(CodeStructureService).scan(`${this.url}/projects/${id}`));
  }
}

function closed({ app, answering, telling }: Running): Promise<void> {
  for (const response of answering) response.destroy();
  telling.unsubscribe();
  return app.close();
}
