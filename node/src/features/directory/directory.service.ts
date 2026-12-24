import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { userInfo } from 'node:os';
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
import type { Observable } from 'rxjs';
import { Place, Root } from '../../place.js';
import { newId } from '../../utils/id.util.js';
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { AccountRepository } from '../account/interfaces/account-repository.interface.js';
import { OWNER } from '../account/constants/account.constant.js';
import { MuteRepository } from '../notice/interfaces/mute-repository.interface.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import { foundedBy } from '../team/team.service.js';
import { DIRECTORY_SPECS } from './constants/directory.constant.js';
import { entersAs, knows, moves, settles, standingOf } from './directory-standing.js';
import type { KnownProject, OldTeam, Organization, Project, Workspace } from './entities/directory.entity.js';
import { DirectoryRepository } from './interfaces/directory-repository.interface.js';
import type {
  DirectoryResponse,
  ProjectResponse,
  WorkspaceResponse,
} from './interfaces/directory-response.interface.js';

const NOWHERE = '없는 프로젝트예요.';
const LOCKED = '관리자만 프로젝트를 바꿀 수 있어요.';
const ARCHIVED = '보관한 프로젝트예요. 관리자가 되살리면 다시 쓸 수 있어요.';

/** 폴더를 맡길 때 함께 정할 수 있는 것이에요. */
type Chosen = Partial<Pick<Project, 'workspace' | 'name' | 'private'>>;

/** 서버가 어떤 프로젝트를 맡고, 누가 어디에 들어가는지 정해요. */
@Injectable()
export class DirectoryService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly accountRepository: AccountRepository,
    private readonly muteRepository: MuteRepository,
    private readonly root: Root,
  ) {}

  get changes(): Observable<void> {
    return this.directoryRepository.changes;
  }

  find(person: string): DirectoryResponse {
    const all = this.known(person);
    const archives = this.directoryRepository.projects().filter(({ archivedAt }) => archivedAt);
    const restorable = this.knownAmong(archives, person).filter(({ standing }) => settles(standing));
    const isIn = (members: { id: string }[]): boolean => members.some(({ id }) => id === person);
    const visible = this.directoryRepository
      .workspaces()
      .filter(
        ({ id, members }) =>
          isIn(members) || [...all, ...restorable].some(({ project }) => project.workspace === id),
      );
    const isAlone = all.length === 1 && visible.length === 1;
    const workspaces = visible.map((workspace): WorkspaceResponse => {
      const isHere = ({ project }: KnownProject): boolean => project.workspace === workspace.id;
      const known = all.filter(isHere);
      const mine = known.filter(({ standing }) => standing.project);
      const archived = restorable.filter(isHere).map(({ project: { id, name } }) => ({ id, name }));
      return {
        id: workspace.id,
        title: this.title(workspace),
        showsProjects: workspace.name !== undefined || !isAlone || archived.length > 0,
        projects: mine.map((project) => this.told(project, person)),
        browsable: archived.length > 0 || known.some(({ enters }) => enters),
        archived,
        guest: !isIn(workspace.members),
        opensFolders: person === OWNER,
      };
    });
    const mine = all.filter(({ standing }) => standing.project);
    const [organization] = this.directoryRepository.organizations();
    const managed = this.organizationOf(person);
    return {
      // 어디에도 들어가 있지 않은 사람에게는 조직의 이름도 알리지 않아요.
      organization:
        organization?.name && workspaces.length ? { id: managed?.id, title: organization.name } : undefined,
      newWorkspace: managed && { asksOrganization: !managed.name },
      workspaces,
      only: isAlone ? mine[0]?.project.id : undefined,
    };
  }

  /** 이 사람이 다루는 조직이에요. 서버를 띄운 사람만 다뤄요. 조직은 첫 프로젝트를 맡길 때 생겨요. */
  organizationOf(person: string): Organization | undefined {
    const [organization] = this.directoryRepository.organizations();
    return person === OWNER ? organization : undefined;
  }

  /** 이 사람이 있는 줄 아는 프로젝트예요. */
  known(person: string): KnownProject[] {
    return this.knownAmong(this.projects(), person);
  }

  /** 보관하지 않은 프로젝트예요. */
  projects(): Project[] {
    return this.directoryRepository.projects().filter(({ archivedAt }) => !archivedAt);
  }

  /** 보관한 프로젝트는 띄우지 않아서 자리가 없어요. */
  place(id: string): Place | undefined {
    const project = this.projects().find((project) => project.id === id);
    return project && new Place(id, project.folder, join(this.root.path, project.dataName));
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

  /** 서버를 띄운 사람이 폴더를 맡기고 그 프로젝트에 들어가요. */
  add(form: unknown): ProjectResponse {
    // 폴더의 이름은 빈칸으로 시작하거나 끝날 수 있어서 다듬지 않아요.
    const named = (form as { folder?: unknown } | undefined)?.folder;
    const { folder, ...chosen } = shaped<{ folder: string } & Chosen>(
      { ...(tidied(form) as object), folder: named },
      'folder',
    );
    const { id } = this.register(folder, chosen);
    return this.existing(id, OWNER).standing.project ? this.one(id, OWNER) : this.join(id, OWNER);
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

  /** 이 워크스페이스들과 그 안의 모든 프로젝트에서 내보내요. 되살렸을 때 돌아오지 않게 보관한 프로젝트에서도 빼요. */
  remove(person: string, workspaces: Workspace[], author: string): void {
    const isLeft = (member: { id: string }): boolean => member.id !== person;
    this.directoryRepository.atomically(() => {
      for (const workspace of workspaces)
        this.directoryRepository.keepWorkspace({ ...workspace, members: workspace.members.filter(isLeft) });
      for (const { id, workspace } of this.directoryRepository.projects()) {
        if (!workspaces.some((item) => item.id === workspace)) continue;
        const team = this.teamRepository.latest(id);
        const members = team.members.filter(isLeft);
        if (members.length < team.members.length) this.teamRepository.add(id, { ...team, members }, author);
      }
    });
  }

  /**
   * 폴더를 맡아요. 이미 맡은 폴더면 그대로 돌려주고, 맡은 폴더가 옮겨졌으면 자리만 고쳐요.
   *
   * 보관한 뒤에 지운 앱과 이름만 같은 새 앱일 수 있어서, 보관한 프로젝트의 폴더가 옮겨졌다고 보지는 않아요.
   */
  register(folder: string, chosen: Chosen = {}): Project {
    const at = appIn(folder);
    return this.directoryRepository.atomically(() => {
      const projects = this.directoryRepository.projects();
      const known = projects.find((project) => project.folder === at);
      if (known?.archivedAt) throw new ConflictException(ARCHIVED);
      if (known) return known;
      const moved = this.projects().find(
        (project) => basename(project.folder) === basename(at) && !existsSync(project.folder),
      );
      if (!moved) return this.founded(at, projects, chosen);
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
        title: this.title(workspace),
      })),
      muted: this.muteRepository.has(id, person),
      problem: existsSync(folder) ? undefined : '폴더가 없어졌어요. 옮겼으면 옮긴 폴더를 열어요.',
    };
  }

  /** 이 사람이 프로젝트를 옮길 수 있는 곳이에요. */
  private destinations({ project, team, standing }: KnownProject, person: string): Workspace[] {
    return this.directoryRepository
      .workspaces()
      .filter(
        (workspace) =>
          workspace.id !== project.workspace && moves(standing, standingOf(person, workspace, team)),
      );
  }

  private knownAmong(projects: Project[], person: string): KnownProject[] {
    return projects.flatMap(({ id }) => this.knownBy(person, id) ?? []);
  }

  private knownBy(person: string, id: string): KnownProject | undefined {
    const project = this.directoryRepository.projects().find((project) => project.id === id);
    if (!project) return undefined;
    const team = this.teamRepository.latest(id);
    const standing = standingOf(person, this.directoryRepository.workspaceOf(id), team);
    if (!knows(standing, project)) return undefined;
    return { project, team, standing, enters: entersAs(standing, project) };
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

  /** 묻지 않고 만든 프로젝트는 초대한 사람만 알아요. 서버가 프로젝트마다 따로 뜨던 때의 데이터가 있으면 이어받아요. */
  private founded(folder: string, projects: Project[], chosen: Chosen): Project {
    const id = newId();
    const folderName = basename(folder).normalize('NFC');
    const isTaken = projects.some(({ dataName }) => dataName.toLowerCase() === folderName.toLowerCase());
    const dataName = isTaken ? id : folderName;
    const old = this.directoryRepository.oldTeam(join(this.root.path, dataName));
    const founder = old?.team.members.find((member) => member.id === OWNER)?.name ?? userInfo().username;
    const project = {
      id,
      workspace: this.workspace(founder, chosen.workspace).id,
      name: chosen.name ?? folderName,
      folder,
      dataName,
      private: chosen.private ?? true,
    };
    this.directoryRepository.keepProject(project);
    const team = old
      ? {
          ...old.team,
          members: old.team.members.map((member) => ({ ...member, manages: member.id === OWNER })),
        }
      : foundedBy(this.accountRepository.person(OWNER)!);
    this.teamRepository.add(id, team, OWNER);
    if (old) this.adopt(old);
    return project;
  }

  /** 이름을 정하기 전에는 누구의 것인지로 불러요. */
  title({ name, members: [{ id }] }: Workspace): string {
    return name ?? `${this.accountRepository.person(id)!.name}의 워크스페이스`;
  }

  /** 고르지 않았으면 처음 만든 곳이에요. 처음 맡을 때 서버를 띄운 사람과 그 사람의 워크스페이스를 만들어요. */
  private workspace(founder: string, chosen?: string): Workspace {
    const workspaces = this.directoryRepository.workspaces();
    const found = chosen ? workspaces.find(({ id }) => id === chosen) : workspaces[0];
    if (found) return found;
    if (chosen) throw new NotFoundException('없는 워크스페이스예요.');
    this.accountRepository.add({ id: OWNER, name: founder });
    const organization = { id: newId() };
    const workspace = { id: newId(), organization: organization.id, members: [{ id: OWNER, manages: true }] };
    this.directoryRepository.keepOrganization(organization);
    this.directoryRepository.keepWorkspace(workspace);
    return workspace;
  }

  /** 한 서버에 사람은 하나라서, 먼저 옮겨 온 사람과 이메일이 같거나 이미 계정이 있으면 옮기지 않아요. */
  private adopt({ team, passwords }: OldTeam): void {
    for (const { person, password } of passwords) {
      const { name, email } = team.members.find(({ id }) => id === person) ?? {};
      if (!name || !email) continue;
      if (this.accountRepository.password(person) || this.accountRepository.personWith(email)) continue;
      this.accountRepository.introduce({ id: person, name, email });
      this.accountRepository.setPassword(person, password);
    }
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
