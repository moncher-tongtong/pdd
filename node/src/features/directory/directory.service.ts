import { isDeepStrictEqual } from 'node:util';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { HttpException } from '@nestjs/common';
import { filter, map, merge } from 'rxjs';
import type { Observable } from 'rxjs';
import { Place } from '../../place.js';
import { Settings } from '../../settings.js';
import { newId } from '../../utils/id.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { AccountRepository } from '../account/interfaces/account-repository.interface.js';
import { MuteRepository } from '../notice/interfaces/mute-repository.interface.js';
import type { Runner } from '../runner/entities/runner.entity.js';
import { Mac } from '../runner/interfaces/mac.interface.js';
import type { LinkedMac } from '../runner/interfaces/mac.interface.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import { foundedBy, withChiefs } from '../team/team.service.js';
import { DIRECTORY_SPECS } from './constants/directory.constant.js';
import { entersAs, knows, links, moves, settles, standingOf } from './directory-standing.js';
import { WORKFLOW_PATH, workflowFor } from './directory-workflow.js';
import type { KnownProject, Organization, Project, Workspace } from './entities/directory.entity.js';
import { DirectoryRepository } from './interfaces/directory-repository.interface.js';
import type {
  DirectoryOrganizationResponse,
  DirectoryResponse,
  MapSyncResponse,
  ProjectMacResponse,
  ProjectResponse,
  WorkspaceResponse,
} from './interfaces/directory-response.interface.js';

const NOWHERE = '프로젝트를 찾을 수 없어요.';
const LOCKED = '관리자만 프로젝트 설정을 바꿀 수 있어요.';
const ARCHIVED = '보관한 프로젝트예요. 관리자가 복원하면 다시 쓸 수 있어요.';
/** 까닭은 운영자끼리만 봐요. */
const SUSPENDED = '이용이 정지된 조직이에요. 서비스 운영자에게 문의해 주세요.';

/** 서버가 어떤 프로젝트를 맡고, 누가 어디에 들어가는지 정해요. */
@Injectable()
export class DirectoryService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly accountRepository: AccountRepository,
    private readonly muteRepository: MuteRepository,
    private readonly settings: Settings,
    private readonly mac: Mac,
  ) {}

  /**
   * 이 사람이 있는 조직과, 들어간 프로젝트의 Mac, 이 사람의 알림이 바뀐 것이에요.
   *
   * 내보낸 것도 알아야 해서, 방금까지 있던 조직의 것도 알려요.
   */
  changes(person: string): Observable<void> {
    const inside = (): string[] => this.directoryRepository.organizationsOf(person).map(({ id }) => id);
    let known = inside();
    return merge(
      this.directoryRepository.changes.pipe(
        filter((changed) => {
          const before = known;
          known = inside();
          return before.includes(changed) || known.includes(changed);
        }),
      ),
      this.muteRepository.changes.pipe(filter((changed) => changed === person)),
      this.mac.changes.pipe(filter((project) => this.isInside(project, person))),
    ).pipe(map(() => undefined));
  }

  find(person: string): DirectoryResponse {
    const everything = this.everything(person);
    const all = everything.filter(({ project }) => !project.archivedAt);
    const restorable = everything.filter(({ project, standing }) => project.archivedAt && settles(standing));
    const isIn = (members: { id: string }[]): boolean => members.some(({ id }) => id === person);
    const organizations = this.directoryRepository.organizationsOf(person).map((organization) => ({
      ...organization,
      problem: this.directoryRepository.isSuspended(organization.id) ? SUSPENDED : undefined,
      visible: this.directoryRepository
        .workspacesIn(organization.id)
        .filter(
          ({ id, members }) =>
            isIn(members) || [...all, ...restorable].some(({ project }) => project.workspace === id),
        ),
    }));
    const open = organizations.filter(({ problem }) => !problem).flatMap(({ visible }) => visible);
    const reachable = all.filter(({ project }) => open.some(({ id }) => id === project.workspace));
    const isAlone = reachable.length === 1 && open.length === 1;
    const told = (workspace: Workspace): WorkspaceResponse => {
      const isHere = ({ project }: KnownProject): boolean => project.workspace === workspace.id;
      const known = all.filter(isHere);
      const mine = known.filter(({ standing }) => standing.project);
      const archived = restorable.filter(isHere).map(({ project: { id, name } }) => ({ id, name }));
      const guest = !isIn(workspace.members);
      return {
        id: workspace.id,
        title: workspace.name,
        showsProjects: !guest || !isAlone || archived.length > 0,
        projects: mine.map((project) => this.told(project, person)),
        browsable: archived.length > 0 || known.some(({ enters }) => enters),
        archived,
        guest,
      };
    };
    const mine = reachable.filter(({ standing }) => standing.project);
    return {
      organizations: organizations
        .filter(({ visible }) => visible.length)
        .map(({ id, name, managers, visible, problem }): DirectoryOrganizationResponse => ({
          id,
          title: name,
          manages: !problem && managers.includes(person),
          workspaces: problem ? [] : visible.map(told),
          problem,
        })),
      only: isAlone ? mine[0]?.project.id : undefined,
    };
  }

  /** 이 사람이 관리하는 조직이에요. 있는 줄 몰라야 하는 조직은 없는 조직과 똑같이 답해요. */
  managedOrganization(id: string, person: string): Organization {
    const organization = this.directoryRepository.organizationsOf(person).find((item) => item.id === id);
    if (!organization) throw new NotFoundException('조직을 찾을 수 없어요.');
    this.assertOpen(id);
    if (!organization.managers.includes(person))
      throw new ForbiddenException('조직의 관리자만 할 수 있어요.');
    return organization;
  }

  /** 이 워크스페이스에서 이 사람이 있는 줄 아는 프로젝트예요. */
  known(workspace: string, person: string): KnownProject[] {
    return this.directoryRepository
      .projectsIn(workspace)
      .filter(({ archivedAt }) => !archivedAt)
      .flatMap((project) => this.knownAs(project, person) ?? []);
  }

  /** 멈춘 조직의 것이면 던져요. 있는 줄 아는 사람에게만 알리게, 볼 수 있는지는 부르는 쪽이 먼저 봐요. */
  assertOpen(organization: string): void {
    if (this.directoryRepository.isSuspended(organization)) throw new ForbiddenException(SUSPENDED);
  }

  /** `find`에 나오지 않는 워크스페이스를 볼 수 없는 까닭이에요. 멈춘 조직의 것인지는 거기 있는 사람에게만 알려요. */
  workspaceRefusal(workspace: string, person: string): HttpException {
    const known = this.directoryRepository.workspace(workspace);
    const isInside =
      this.directoryRepository.workspacesOf(person).some(({ id }) => id === workspace) ||
      this.directoryRepository.projectsOf(person).some((project) => project.workspace === workspace);
    return known && isInside && this.directoryRepository.isSuspended(known.organization)
      ? new ForbiddenException(SUSPENDED)
      : new NotFoundException('워크스페이스를 찾을 수 없어요.');
  }

  /** 지금 열 수 있는 프로젝트의 자리예요. 보관했거나 조직이 멈춘 프로젝트는 띄우지도 일을 시키지도 않아서 없어요. */
  place(id: string): Place | undefined {
    const project = this.directoryRepository.project(id);
    if (!project || project.archivedAt) return undefined;
    const { organization } = this.directoryRepository.workspaceOf(id);
    if (this.directoryRepository.isSuspended(organization)) return undefined;
    return new Place(id, organization, this.settings.dataOf(id));
  }

  isInside(project: string, person: string): boolean {
    return this.teamRepository.latest(project).members.some(({ id }) => id === person);
  }

  /** 이 사람이 프로젝트의 것을 볼 수 없는 까닭이에요. 있는 줄 몰라야 하는 프로젝트는 없는 프로젝트와 똑같이 답해요. */
  refusal(project: string, person: string | undefined): HttpException | undefined {
    if (!person) return new UnauthorizedException('로그인해야 해요.');
    const known = this.knownBy(person, project);
    if (!known) return new NotFoundException(NOWHERE);
    if (this.isSuspended(project)) return new ForbiddenException(SUSPENDED);
    if (known.project.archivedAt) return new ConflictException(ARCHIVED);
    return known.standing.project ? undefined : new ForbiddenException('프로젝트에 들어가야 볼 수 있어요.');
  }

  edit(id: string, form: unknown, person: string): ProjectResponse {
    const { project } = this.managed(id, person);
    const changed = shaped<Pick<Project, 'name' | 'private'>>(tidied(form), 'project');
    this.directoryRepository.keepProject({ ...project, ...changed });
    return this.one(id, person);
  }

  /** 하는 일이 있는지는 보지 않아요. 멈춘 것을 본 바로 그 자리에서 불러요. */
  archive(id: string, person: string): void {
    const { project } = this.managed(id, person);
    this.directoryRepository.keepProject({ ...project, archivedAt: Date.now() / 1000 });
  }

  restore(id: string, person: string): ProjectResponse {
    const { project, standing } = this.found(id, person);
    if (!settles(standing)) throw new ForbiddenException(LOCKED);
    this.directoryRepository.keepProject({ ...project, archivedAt: undefined });
    return this.one(id, person);
  }

  /** 옮긴 곳에 없는 사람도 프로젝트에는 그대로 있어서 손님이 돼요. */
  move(id: string, form: unknown, person: string): ProjectResponse {
    const { workspace } = shaped<Pick<Project, 'workspace'>>(form, 'move');
    const known = this.existing(id, person);
    // 부른 사람이 모르는 곳이 정말 있는지는 알 수 없게, 없는 곳과 똑같이 답해요.
    if (!this.destinations(known, person).some((destination) => destination.id === workspace))
      throw new ForbiddenException(
        '지금 워크스페이스와 옮길 워크스페이스를 모두 관리하는 사람만 프로젝트를 옮길 수 있어요.',
      );
    this.directoryRepository.keepProject({ ...known.project, workspace });
    return this.one(id, person);
  }

  join(id: string, person: string): ProjectResponse {
    const { team, enters } = this.existing(id, person);
    if (!enters) throw new ConflictException('이미 들어가 있는 프로젝트예요.');
    const seat = team.members.find((member) => member.id === person);
    const others = team.members.filter((member) => member !== seat);
    const me = {
      ...this.accountRepository.person(person)!,
      roles: seat?.roles ?? [],
      manages: enters === 'manager',
    };
    this.teamRepository.add(id, { ...team, members: [...others, me] }, person);
    return this.one(id, person);
  }

  /** 워크스페이스에 더하거나, 이미 있으면 관리자로 올리거나 내려요. */
  seat(workspace: Workspace, person: string, manages: boolean): void {
    const seat = { id: person, manages };
    const members = workspace.members.some(({ id }) => id === person)
      ? workspace.members.map((member) => (member.id === person ? seat : member))
      : [...workspace.members, seat];
    this.directoryRepository.keepWorkspace({ ...workspace, members });
  }

  /** 조직의 CEO, CTO, CFO를 모든 워크스페이스와 프로젝트에 들여요. 되살려도 맞게 보관한 프로젝트에도 들여요. */
  seatChiefs({ id, chiefs }: Organization, author: string): void {
    const people = new Set(chiefs.map(({ person }) => person));
    for (const workspace of this.directoryRepository.workspacesIn(id)) {
      const missing = [...people].filter(
        (person) => !workspace.members.some((member) => member.id === person),
      );
      if (missing.length) {
        const members = [...workspace.members, ...missing.map((person) => ({ id: person, manages: false }))];
        this.directoryRepository.keepWorkspace({ ...workspace, members });
      }
      for (const project of this.directoryRepository.projectsIn(workspace.id)) {
        const team = this.teamRepository.latest(project.id);
        const next = withChiefs(team, chiefs);
        if (!isDeepStrictEqual(team, next)) this.teamRepository.add(project.id, next, author);
      }
    }
  }

  /** 이 워크스페이스들과 그 안의 모든 프로젝트에서 내보내요. 되살렸을 때 돌아오지 않게 보관한 프로젝트에서도 빼요. */
  remove(person: string, workspaces: Workspace[], author: string): void {
    const isLeft = (member: { id: string }): boolean => member.id !== person;
    this.directoryRepository.atomically(() => {
      for (const workspace of workspaces) {
        this.directoryRepository.keepWorkspace({ ...workspace, members: workspace.members.filter(isLeft) });
        for (const { id } of this.directoryRepository.projectsIn(workspace.id)) {
          const team = this.teamRepository.latest(id);
          const members = team.members.filter(isLeft);
          if (members.length < team.members.length) this.teamRepository.add(id, { ...team, members }, author);
        }
      }
    });
  }

  /** Mac의 주인이 관리하고, 초대한 사람만 아는 프로젝트를 만들어요. 손님에게는 없는 워크스페이스와 똑같이 답해요. */
  create(workspace: string, name: string, { person, id }: Runner): ProjectResponse {
    const place = this.directoryRepository.workspace(workspace);
    if (!place?.members.some((member) => member.id === person))
      throw new NotFoundException('워크스페이스를 찾을 수 없어요.');
    this.assertOpen(place.organization);
    if (this.known(workspace, person).some(({ project }) => project.name === name))
      throw new ConflictException(
        '같은 이름의 프로젝트가 이미 있어요. 다른 이름을 입력하거나 그 프로젝트의 설정에서 이 Mac을 연결해 주세요.',
      );
    const project = { id: newId(), workspace, name, private: true, runner: { person, id } };
    this.directoryRepository.atomically(() => {
      this.directoryRepository.addProject(project);
      const { chiefs } = this.directoryRepository.organization(place.organization)!;
      this.teamRepository.add(project.id, foundedBy(this.accountRepository.person(person)!, chiefs), person);
    });
    return this.one(project.id, person);
  }

  /** 이 사람이 Mac을 잇거나 끊을 수 있는 프로젝트예요. */
  linkable(id: string, person: string): Project {
    const { project, standing } = this.existing(id, person);
    if (!links(standing))
      throw new ForbiddenException('프로젝트의 관리자만 Mac을 연결하거나 연결을 끊을 수 있어요.');
    return project;
  }

  /** 사람마다 자기 Mac에서 일하는 프로젝트가 아니면 던져요. */
  assertJoinable(id: string, person: string): void {
    const refusal = this.refusal(id, person);
    if (refusal) throw refusal;
    if (!this.directoryRepository.project(id)!.repository)
      throw new ConflictException('앱의 저장소가 GitHub에 있어야 사람마다 자기 Mac을 연결할 수 있어요.');
  }

  /** 프로젝트의 Mac이 알려 준 앱의 GitHub 저장소를 적고, 바뀌었는지 돌려줘요. 다른 Mac이 알린 것은 적지 않아요. */
  settleRepository(id: string, by: Runner, repository: string | undefined): boolean {
    const project = this.directoryRepository.project(id)!;
    if (project.repository === repository) return false;
    if (project.runner?.person !== by.person || project.runner.id !== by.id) return false;
    this.directoryRepository.keepProject({ ...project, repository, mapSyncedAt: undefined });
    return true;
  }

  /** 지금 열 수 있는 프로젝트의 앱이 있는 GitHub 저장소예요. */
  repositoryOf(id: string): string | undefined {
    return this.place(id) && this.directoryRepository.project(id)!.repository;
  }

  mapSynced(id: string): void {
    const project = this.directoryRepository.project(id)!;
    this.directoryRepository.keepProject({ ...project, mapSyncedAt: Date.now() / 1000 });
  }

  /** 하는 일이 있는지는 보지 않아요. 멈춘 것을 본 바로 그 자리에서 불러요. */
  link(id: string, runner: Runner): void {
    const project = this.directoryRepository.project(id)!;
    this.directoryRepository.keepProject({ ...project, runner, unlinkedAt: undefined });
  }

  /** `link`처럼 하는 일이 있는지는 보지 않아요. */
  unlink(id: string): void {
    const project = this.directoryRepository.project(id)!;
    this.directoryRepository.keepProject({ ...project, unlinkedAt: Date.now() / 1000 });
  }

  /** 이 사람이 바꿀 수 있는 프로젝트예요. */
  managed(id: string, person: string): KnownProject {
    const known = this.existing(id, person);
    if (!settles(known.standing)) throw new ForbiddenException(LOCKED);
    return known;
  }

  one(id: string, person: string): ProjectResponse {
    return this.told(this.existing(id, person), person);
  }

  private told(known: KnownProject, person: string): ProjectResponse {
    const { id, name, private: closed, repository } = known.project;
    const archivable = settles(known.standing);
    const mac = this.mac.linked(id);
    const myMac = this.mac.linked(id, person);
    return {
      id,
      name,
      private: closed,
      locked: archivable ? undefined : LOCKED,
      archivable,
      linkable: links(known.standing),
      destinations: this.destinations(known, person).map((workspace) => ({
        id: workspace.id,
        title: workspace.name,
      })),
      muted: this.muteRepository.has(id, person),
      mac: mac && this.shown(mac, person),
      individual: repository !== undefined,
      myMac: myMac && this.shown(myMac, person),
      mapSync: this.mapSync(known.project),
    };
  }

  private mapSync({ id, repository, mapSyncedAt: syncedAt }: Project): MapSyncResponse {
    if (!repository)
      return {
        problem:
          '기능 맵을 업데이트할 CI가 연결되어 있지 않아요. 앱의 저장소를 GitHub에 올리면 연결할 수 있어요.',
      };
    return {
      syncedAt,
      problem: syncedAt
        ? undefined
        : '기능 맵을 업데이트할 CI가 연결되어 있지 않아요. 프로젝트 설정에 있는 워크플로를 앱의 저장소에 추가하면 연결돼요.',
      workflow: { path: WORKFLOW_PATH, text: workflowFor(this.settings.url, id) },
    };
  }

  private shown({ person: owner, ...mac }: LinkedMac, person: string): ProjectMacResponse {
    return { ...mac, owner: this.accountRepository.person(owner)!.name, mine: owner === person };
  }

  /** 이 사람이 프로젝트를 옮길 수 있는 곳이에요. 다른 조직으로는 옮기지 않아요. */
  private destinations({ project, team, standing }: KnownProject, person: string): Workspace[] {
    const { organization } = this.directoryRepository.workspaceOf(project.id);
    return this.directoryRepository
      .workspacesIn(organization)
      .filter(
        (workspace) =>
          workspace.id !== project.workspace && moves(standing, standingOf(person, workspace, team)),
      );
  }

  /** 이 사람이 있는 줄 아는 모든 프로젝트예요. 보관한 것까지예요. */
  private everything(person: string): KnownProject[] {
    const workspaces = this.directoryRepository.workspacesOf(person);
    const elsewhere = this.directoryRepository
      .projectsOf(person)
      .filter(({ workspace }) => !workspaces.some(({ id }) => id === workspace));
    return [...workspaces.flatMap(({ id }) => this.directoryRepository.projectsIn(id)), ...elsewhere].flatMap(
      (project) => this.knownAs(project, person) ?? [],
    );
  }

  private knownAs(project: Project, person: string): KnownProject | undefined {
    const team = this.teamRepository.latest(project.id);
    const standing = standingOf(person, this.directoryRepository.workspaceOf(project.id), team);
    if (!knows(standing, project)) return undefined;
    return { project, team, standing, enters: entersAs(standing, project) };
  }

  private knownBy(person: string, id: string): KnownProject | undefined {
    const project = this.directoryRepository.project(id);
    return project && this.knownAs(project, person);
  }

  private isSuspended(project: string): boolean {
    return this.directoryRepository.isSuspended(this.directoryRepository.workspaceOf(project).organization);
  }

  /** 보관한 것까지예요. */
  private found(id: string, person: string): KnownProject {
    const known = this.knownBy(person, id);
    if (!known) throw new NotFoundException(NOWHERE);
    if (this.isSuspended(id)) throw new ForbiddenException(SUSPENDED);
    return known;
  }

  private existing(id: string, person: string): KnownProject {
    const known = this.found(id, person);
    if (known.project.archivedAt) throw new ConflictException(ARCHIVED);
    return known;
  }
}

function shaped<Form>(form: unknown, name: string): Form {
  const errors = shapeErrors(form, DIRECTORY_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return form as Form;
}
