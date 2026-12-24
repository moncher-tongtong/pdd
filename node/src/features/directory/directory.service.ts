import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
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
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import { foundedBy } from '../team/team.service.js';
import { DIRECTORY_SPECS } from './constants/directory.constant.js';
import { entersAs, knows, moves, settles, standingOf } from './directory-standing.js';
import type { KnownProject, Organization, Project, Workspace } from './entities/directory.entity.js';
import { DirectoryRepository } from './interfaces/directory-repository.interface.js';
import type {
  DirectoryOrganizationResponse,
  DirectoryResponse,
  ProjectResponse,
  WorkspaceResponse,
} from './interfaces/directory-response.interface.js';

const NOWHERE = '없는 프로젝트예요.';
const LOCKED = '관리자만 프로젝트를 바꿀 수 있어요.';
const ARCHIVED = '보관한 프로젝트예요. 관리자가 되살리면 다시 쓸 수 있어요.';

/** 서버가 어떤 프로젝트를 맡고, 누가 어디에 들어가는지 정해요. */
@Injectable()
export class DirectoryService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly accountRepository: AccountRepository,
    private readonly muteRepository: MuteRepository,
    private readonly settings: Settings,
  ) {}

  /** 이 사람이 있는 조직과 이 사람의 알림이 바뀐 것이에요. 내보낸 것도 알아야 해서, 방금까지 있던 조직의 것도 알려요. */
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
    ).pipe(map(() => undefined));
  }

  find(person: string): DirectoryResponse {
    const everything = this.everything(person);
    const all = everything.filter(({ project }) => !project.archivedAt);
    const restorable = everything.filter(({ project, standing }) => project.archivedAt && settles(standing));
    const isIn = (members: { id: string }[]): boolean => members.some(({ id }) => id === person);
    const organizations = this.directoryRepository.organizationsOf(person).map((organization) => ({
      ...organization,
      visible: this.directoryRepository
        .workspacesIn(organization.id)
        .filter(
          ({ id, members }) =>
            isIn(members) || [...all, ...restorable].some(({ project }) => project.workspace === id),
        ),
    }));
    const isAlone = all.length === 1 && organizations.flatMap(({ visible }) => visible).length === 1;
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
    const mine = all.filter(({ standing }) => standing.project);
    return {
      organizations: organizations
        .filter(({ visible }) => visible.length)
        .map(({ id, name, managers, visible }): DirectoryOrganizationResponse => ({
          id,
          title: name,
          manages: managers.includes(person),
          workspaces: visible.map(told),
        })),
      only: isAlone ? mine[0]?.project.id : undefined,
    };
  }

  /** 이 사람이 관리하는 조직이에요. 있는 줄 몰라야 하는 조직은 없는 조직과 똑같이 답해요. */
  managedOrganization(id: string, person: string): Organization {
    const organization = this.directoryRepository.organizationsOf(person).find((item) => item.id === id);
    if (!organization) throw new NotFoundException('없는 조직이에요.');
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

  /** 보관한 프로젝트는 띄우지 않아서 자리가 없어요. */
  place(id: string): Place | undefined {
    const project = this.directoryRepository.project(id);
    if (!project || project.archivedAt) return undefined;
    const { organization } = this.directoryRepository.workspaceOf(id);
    return new Place(id, organization, project.folder, join(this.settings.data, 'projects', id));
  }

  isInside(project: string, person: string): boolean {
    return this.teamRepository.latest(project).members.some(({ id }) => id === person);
  }

  /** 이 사람이 프로젝트의 것을 볼 수 없는 까닭이에요. 있는 줄 몰라야 하는 프로젝트는 없는 프로젝트와 똑같이 답해요. */
  refusal(project: string, person: string | undefined): HttpException | undefined {
    if (!person) return new UnauthorizedException('로그인해야 해요.');
    const known = this.knownBy(person, project);
    if (!known) return new NotFoundException(NOWHERE);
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
      throw new ForbiddenException('두 곳을 모두 관리하는 사람만 다른 워크스페이스로 옮길 수 있어요.');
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

  /**
   * 이 사람의 프로젝트로 폴더를 맡아요. 이미 맡은 폴더면 그대로 돌려주고, 맡은 폴더가 옮겨졌으면 자리만 고쳐요.
   *
   * 보관한 뒤에 지운 앱과 이름만 같은 새 앱일 수 있어서, 보관한 프로젝트의 폴더가 옮겨졌다고 보지는 않아요.
   */
  register(folder: string, workspace: string, person: string): Project {
    const at = appIn(folder);
    return this.directoryRepository.atomically(() => {
      const held = this.directoryRepository.projectAt(at);
      if (held) {
        if (!this.knownAs(held, person))
          throw new ConflictException(`다른 사람의 프로젝트가 이미 맡은 폴더예요: ${at}`);
        if (held.archivedAt) throw new ConflictException(ARCHIVED);
        return held;
      }
      const moved = this.everything(person).find(
        ({ project }) =>
          !project.archivedAt && basename(project.folder) === basename(at) && !existsSync(project.folder),
      )?.project;
      if (!moved) return this.founded(at, workspace, person);
      const project = { ...moved, folder: at };
      this.directoryRepository.keepProject(project);
      return project;
    });
  }

  /** 이 사람이 바꿀 수 있는 프로젝트예요. */
  managed(id: string, person: string): KnownProject {
    const known = this.existing(id, person);
    if (!settles(known.standing)) throw new ForbiddenException(LOCKED);
    return known;
  }

  private one(id: string, person: string): ProjectResponse {
    return this.told(this.existing(id, person), person);
  }

  private told(known: KnownProject, person: string): ProjectResponse {
    const { id, name, folder, private: closed } = known.project;
    const archivable = settles(known.standing);
    return {
      id,
      name,
      private: closed,
      locked: archivable ? undefined : LOCKED,
      archivable,
      destinations: this.destinations(known, person).map((workspace) => ({
        id: workspace.id,
        title: workspace.name,
      })),
      muted: this.muteRepository.has(id, person),
      problem: existsSync(folder) ? undefined : '폴더가 없어졌어요. 옮겼으면 옮긴 폴더를 열어요.',
    };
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

  /** 보관한 것까지예요. */
  private found(id: string, person: string): KnownProject {
    const known = this.knownBy(person, id);
    if (!known) throw new NotFoundException(NOWHERE);
    return known;
  }

  private existing(id: string, person: string): KnownProject {
    const known = this.found(id, person);
    if (known.project.archivedAt) throw new ConflictException(ARCHIVED);
    return known;
  }

  /** 초대한 사람만 아는 프로젝트로 만들어요. */
  private founded(folder: string, workspace: string, person: string): Project {
    const project = {
      id: newId(),
      workspace,
      name: basename(folder).normalize('NFC'),
      folder,
      private: true,
    };
    this.directoryRepository.addProject(project);
    this.teamRepository.add(project.id, foundedBy(this.accountRepository.person(person)!), person);
    return project;
  }
}

function shaped<Form>(form: unknown, name: string): Form {
  const errors = shapeErrors(form, DIRECTORY_SPECS, name, '$');
  if (errors.length) throw new BadRequestException(errors);
  return form as Form;
}

/** `folder`의 앱 저장소예요. 나눠 받은 작업 폴더(git worktree)면 원래 저장소예요. */
function appIn(folder: string): string {
  if (!existsSync(folder)) throw new BadRequestException(`없는 폴더예요: ${folder}`);
  const at = realpathSync.native(folder);
  const git = join(at, '.git');
  const [, origin] =
    (statSync(git, { throwIfNoEntry: false })?.isFile() &&
      /^gitdir: (.+)\/\.git\/worktrees\/[^/]+$/m.exec(readFileSync(git, 'utf8'))) ||
    [];
  const app = origin ? realpathSync.native(resolve(at, origin)) : at;
  if (!existsSync(join(app, 'product', 'map.json')))
    throw new BadRequestException(`PDD로 만드는 앱의 폴더가 아니에요. product/map.json이 없어요: ${app}`);
  return app;
}
