import { BadRequestException, GoneException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { INestApplicationContext } from '@nestjs/common';
import type { Request } from 'express';
import type { CallReport, Turn, TurnReport } from '../../runner/runner.contract.js';
import { isUuid } from '../../utils/check.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { acting, hashOf } from '../account/account.service.js';
import type { Pass } from '../account/entities/account.entity.js';
import { CodeStructureService } from '../code-structure/code-structure.service.js';
import { DirectoryService } from '../directory/directory.service.js';
import type { ProjectResponse } from '../directory/interfaces/directory-response.interface.js';
import { RunningProjects } from '../directory/interfaces/running-projects.interface.js';
import { FeatureRequestService } from '../feature-request/feature-request.service.js';
import { ProductDefinitionService } from '../product-definition/product-definition.service.js';
import { RequestBuildService } from '../request-build/request-build.service.js';
import { secret } from '../sign-in/sign-in.service.js';
import { assertIdle, WorkService } from '../work/work.service.js';
import { RUNNER_SPECS } from './constants/runner.constant.js';
import type { Runner } from './entities/runner.entity.js';
import { seatOf } from './interfaces/mac.interface.js';
import { RunnerRepository } from './interfaces/runner-repository.interface.js';
import type { RunnerPassResponse } from './interfaces/runner-response.interface.js';
import { RunnerHub } from './runner.hub.js';

/** 누가 어느 Mac을 어느 프로젝트에 이을 수 있고, 그 Mac이 보낸 것 가운데 무엇을 받을지 정해요. */
@Injectable()
export class RunnerService {
  private readonly logger = new Logger(RunnerService.name);

  constructor(
    private readonly runnerRepository: RunnerRepository,
    private readonly runnerHub: RunnerHub,
    private readonly directoryService: DirectoryService,
    private readonly runningProjects: RunningProjects,
  ) {}

  callerOf({ headers }: Request): Runner | undefined {
    const [, token] = /^Bearer (\S+)$/.exec(headers.authorization ?? '') ?? [];
    return token ? this.runnerRepository.withToken(hashOf(token)) : undefined;
  }

  admit(id: string, form: unknown, { person, hash }: Pass): RunnerPassResponse {
    if (!isUuid(id)) throw new BadRequestException('Mac의 id는 UUID여야 해요.');
    const { name } = shaped<{ name: string }>(form, 'runner');
    const token = secret();
    this.runnerHub.admit({ person, id, name }, { token: hashOf(token), session: hash });
    return { token };
  }

  start(form: unknown, person: string): ProjectResponse {
    const { workspace, name, runner } = shaped<Record<'workspace' | 'name' | 'runner', string>>(
      form,
      'project',
    );
    return this.directoryService.create(workspace, name, this.owned(person, runner));
  }

  async link(project: string, form: unknown, person: string): Promise<ProjectResponse> {
    const { runner: last, unlinkedAt, repository } = this.directoryService.linkable(project, person);
    const mac = this.owned(person, shaped<{ runner: string }>(form, 'link').runner);
    const isOther = last?.person !== person || last.id !== mac.id;
    // 같은 Mac에 다시 이으면 앱의 폴더를 바꾸는 거예요. 지금 그 폴더에서 일하지 않으면 멈출 일이 없어요.
    if (!isOther && this.runnerHub.away(project)) this.directoryService.link(project, mac);
    else
      await this.whenIdle(project, person, isOther ? 'Mac을 바꿔 주세요.' : '폴더를 바꿔 주세요.', () => {
        this.directoryService.link(project, mac);
        this.runnerRepository.leave(project, person);
        // 앞의 주인은 프로젝트의 Mac이 아니게 돼도, 자기가 시킨 일은 계속 자기 Mac에서 해요.
        if (repository && last && !unlinkedAt && last.person !== person)
          this.runnerRepository.join(project, last);
      });
    this.runnerHub.relinked(project);
    return this.directoryService.one(project, person);
  }

  async unlink(project: string, person: string): Promise<void> {
    this.directoryService.linkable(project, person);
    await this.whenIdle(project, person, 'Mac 연결을 끊어 주세요.', () =>
      this.directoryService.unlink(project),
    );
    this.runnerHub.relinked(project);
  }

  /** 이 사람이 시킨 일만 이 사람의 Mac이 해요. 프로젝트의 Mac은 그대로예요. */
  join(project: string, form: unknown, person: string): ProjectResponse {
    this.directoryService.assertJoinable(project, person);
    this.runnerRepository.join(project, this.owned(person, shaped<{ runner: string }>(form, 'link').runner));
    this.runnerHub.relinked(project);
    return this.directoryService.one(project, person);
  }

  leave(project: string, person: string): void {
    this.directoryService.assertJoinable(project, person);
    this.runnerRepository.leave(project, person);
    this.runnerHub.relinked(project);
  }

  /** 맡은 프로젝트의 앱을 띄워서 기다리던 일이 이어지게 하고, 할 일이 생길 때까지 붙잡아 둬요. */
  async turn(runner: Runner, report: TurnReport): Promise<Turn> {
    const mine = this.runnerRepository.projectsOf(runner);
    const opened = report.projects.filter(({ id }) => mine.includes(id));
    for (const { id, repository } of opened)
      if (
        repository !== undefined &&
        this.directoryService.settleRepository(id, runner, repository ?? undefined)
      )
        this.runnerHub.relinked(id);
    const drop = (await Promise.all(opened.map(({ id, copies }) => this.leftovers(id, copies)))).flat();
    return { ...(await this.runnerHub.turn(runner, report, !drop.length)), drop };
  }

  report(runner: Runner, id: string, report: CallReport): void {
    if (!this.runnerHub.report(runner, id, report))
      throw new GoneException('이 Mac에 요청한 작업이 아니에요.');
  }

  async receiveDefinition(runner: Runner, project: string, definition: unknown): Promise<void> {
    await this.ask(runner, project, (app) => {
      if (this.isLatest(runner, project, app)) app.get(ProductDefinitionService).receive(definition);
    });
  }

  async receiveStructure(runner: Runner, project: string, structure: unknown): Promise<void> {
    const errors = await this.ask(runner, project, (app) =>
      this.isLatest(runner, project, app) ? app.get(CodeStructureService).receive(structure) : [],
    );
    // Mac의 화면에 한 줄로 보여서, 스캐너를 고칠 실마리가 될 첫 번째만 알려요.
    if (errors.length)
      throw new BadRequestException(`앱 코드를 분석한 결과의 형식이 맞지 않아요. ${errors[0]}`);
  }

  /**
   * 요청을 지웠거나 이미 `main`에 합쳐서 쓸 일이 없는 사본이에요. 서버를 백업으로 되돌리면 그 뒤에 받은 요청의 코드는
   * Mac에만 남아서, 모르는 요청의 사본은 지우게 하지 않아요.
   *
   * 데이터가 깨진 프로젝트 하나 때문에 그 Mac의 다른 일이 멈추지 않게 해요.
   */
  private async leftovers(project: string, copies: string[]): Promise<Turn['drop']> {
    try {
      return await this.runningProjects.ask(project, (app) => {
        const merged = app.get(RequestBuildService).merged(copies);
        const drops = [
          ...app.get(FeatureRequestService).removed(copies),
          ...merged.map((request) => ({ request })),
        ];
        return drops.map((drop) => ({ project, ...drop }));
      });
    } catch (error) {
      this.logger.error(`Mac에 연결한 프로젝트를 열지 못했어요: ${project}`, (error as Error).stack);
      return [];
    }
  }

  /**
   * 마지막으로 합친 Mac인지예요. 다른 Mac의 앱 폴더에는 그것이 아직 없어서, 거기서 읽은 것을 받으면 맵이 옛것으로 돌아가요.
   */
  private isLatest(runner: Runner, project: string, app: INestApplicationContext): boolean {
    const lander = app.get(RequestBuildService).lander();
    const latest = this.runnerHub.linked(project, lander) ?? this.runnerHub.linked(project);
    return latest !== undefined && seatOf(latest) === seatOf(runner);
  }

  private ask<Answer>(
    runner: Runner,
    project: string,
    question: (app: INestApplicationContext) => Answer,
  ): Promise<Answer> {
    if (!this.runnerRepository.projectsOf(runner).includes(project))
      throw new NotFoundException('이 Mac에 연결한 프로젝트가 아니에요.');
    return this.runningProjects.ask(project, question);
  }

  /**
   * 일이 없는 것을 본 그 자리에서 바꿔서, 그사이에 새로 시작하는 일이 없게 해요. 기다리는 사이에 이을 수 없게 된 사람이면
   * 바꾸지 않아요.
   *
   * 일할 Mac이 없거나 꺼졌으면 남은 일도 Mac을 기다리기만 해서 있어도 바꿔요.
   */
  private whenIdle(project: string, person: string, then: string, change: () => void): Promise<void> {
    return this.runningProjects.askWhenIdle(project, (app) =>
      acting.run({ member: person }, () => {
        this.directoryService.linkable(project, person);
        if (this.runnerHub.linked(project)?.online) assertIdle(app.get(WorkService).list(), then, true);
        change();
      }),
    );
  }

  private owned(person: string, id: string): Runner {
    const runner = this.runnerRepository.find(person, id);
    if (!runner) throw new NotFoundException('내 Mac을 찾을 수 없어요. 연결할 Mac에서 Nod를 켜 주세요.');
    return runner;
  }
}

function shaped<Form>(form: unknown, name: string): Form {
  const filled = tidied(form);
  const errors = shapeErrors(filled, RUNNER_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return filled as Form;
}
