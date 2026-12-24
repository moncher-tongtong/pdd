import { randomUUID } from 'node:crypto';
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
import { shapeErrors, tidied } from '../../utils/shape.util.js';
import { AccountRepository } from '../account/interfaces/account-repository.interface.js';
import { OWNER } from '../account/constants/account.constant.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import { foundedBy } from '../team/team.service.js';
import { DIRECTORY_SPECS } from './constants/directory.constant.js';
import { entersAs, knows, settles, standingOf } from './directory-standing.js';
import type { KnownProject, OldTeam, Project, Standing, Workspace } from './entities/directory.entity.js';
import { DirectoryRepository } from './interfaces/directory-repository.interface.js';
import type {
  DirectoryResponse,
  ProjectResponse,
  WorkspaceResponse,
} from './interfaces/directory-response.interface.js';

const newId = (): string => randomUUID().slice(0, 8);

const NOWHERE = '없는 프로젝트예요.';
const LOCKED = '관리자만 프로젝트를 바꿀 수 있어요.';

/** 서버가 어떤 프로젝트를 맡고, 누가 어디에 들어가는지 정해요. */
@Injectable()
export class DirectoryService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly accountRepository: AccountRepository,
    private readonly root: Root,
  ) {}

  get changes(): Observable<void> {
    return this.directoryRepository.changes;
  }

  find(person: string): DirectoryResponse {
    const all = this.known(person);
    const workspaces = this.directoryRepository.workspaces().flatMap((workspace): WorkspaceResponse[] => {
      const known = all.filter(({ project }) => project.workspace === workspace.id);
      const mine = known.filter(({ standing }) => standing.project);
      const guest = !workspace.members.some(({ id }) => id === person);
      if (guest && !mine.length) return [];
      return [
        {
          id: workspace.id,
          title: this.title(workspace, known),
          projects: mine.map(({ project, standing }) => told(project, standing)),
          open: known.length - mine.length,
          guest,
        },
      ];
    });
    const mine = all.filter(({ standing }) => standing.project);
    return { workspaces, only: all.length === 1 ? mine[0]?.project.id : undefined };
  }

  /** 이 사람이 있는 줄 아는 프로젝트예요. */
  known(person: string): KnownProject[] {
    return this.projects().flatMap(({ id }) => this.knownBy(person, id) ?? []);
  }

  projects(): Project[] {
    return this.directoryRepository.projects();
  }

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
    return known.standing.project ? undefined : new ForbiddenException('프로젝트에 들어가야 볼 수 있어요.');
  }

  /** 서버를 띄운 사람이 폴더를 맡기고 그 프로젝트에 들어가요. */
  add(form: unknown): ProjectResponse {
    const { id } = this.register(shaped<{ folder: string }>(form, 'folder').folder);
    const { project, standing } = this.existing(id, OWNER);
    return standing.project ? told(project, standing) : this.join(id, OWNER);
  }

  edit(id: string, form: unknown, person: string): ProjectResponse {
    const { project, standing } = this.existing(id, person);
    if (!settles(standing)) throw new ForbiddenException(LOCKED);
    const changed = { ...project, ...shaped<Pick<Project, 'name' | 'private'>>(tidied(form), 'project') };
    this.directoryRepository.keepProject(changed);
    return told(changed, standing);
  }

  join(id: string, person: string): ProjectResponse {
    const { project, team, standing, enters } = this.existing(id, person);
    if (!enters) throw new ConflictException('이미 들어가 있는 프로젝트예요.');
    const seat = team.members.find((member) => member.id === person);
    const others = team.members.filter((member) => member !== seat);
    const me = {
      ...this.accountRepository.person(person)!,
      roles: seat?.roles ?? [],
      manages: enters === 'manager',
    };
    this.teamRepository.add(id, { ...team, members: [...others, me] }, person);
    return told(project, { ...standing, project: enters });
  }

  /** 폴더를 맡아요. 이미 맡은 폴더면 그대로 돌려주고, 맡은 폴더가 옮겨졌으면 자리만 고쳐요. */
  register(folder: string): Project {
    const at = appIn(folder);
    return this.directoryRepository.atomically(() => {
      const projects = this.projects();
      const known = projects.find((project) => project.folder === at);
      if (known) return known;
      const moved = projects.find(
        (project) => basename(project.folder) === basename(at) && !existsSync(project.folder),
      );
      if (!moved) return this.founded(at, projects);
      const project = { ...moved, folder: at };
      this.directoryRepository.keepProject(project);
      return project;
    });
  }

  private knownBy(person: string, id: string): KnownProject | undefined {
    const project = this.projects().find((project) => project.id === id);
    if (!project) return undefined;
    const team = this.teamRepository.latest(id);
    const standing = standingOf(person, this.directoryRepository.workspaceOf(id), team);
    if (!knows(standing, project)) return undefined;
    return { project, team, standing, enters: entersAs(standing, project) };
  }

  private existing(id: string, person: string): KnownProject {
    const known = this.knownBy(person, id);
    if (!known) throw new NotFoundException(NOWHERE);
    return known;
  }

  /** 묻지 않고 만든 프로젝트라서 초대한 사람만 알아요. 서버가 프로젝트마다 따로 뜨던 때의 데이터가 있으면 이어받아요. */
  private founded(folder: string, projects: Project[]): Project {
    const id = newId();
    const name = basename(folder).normalize('NFC');
    const isTaken = projects.some(({ dataName }) => dataName.toLowerCase() === name.toLowerCase());
    const dataName = isTaken ? id : name;
    const old = this.directoryRepository.oldTeam(join(this.root.path, dataName));
    const founder = old?.team.members.find((member) => member.id === OWNER)?.name ?? userInfo().username;
    const project = { id, workspace: this.workspace(founder).id, name, folder, dataName, private: true };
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

  /** 이름을 정하기 전에는, 하나뿐인 프로젝트의 이름이나 누구의 것인지로 불러요. */
  title({ name, members }: Workspace, known: KnownProject[]): string {
    if (name) return name;
    if (known.length === 1) return known[0].project.name;
    const [{ id }] = members;
    return `${this.accountRepository.person(id)!.name}의 워크스페이스`;
  }

  /** 처음 맡을 때 서버를 띄운 사람과 그 사람의 워크스페이스를 만들어요. */
  private workspace(founder: string): Workspace {
    const [first] = this.directoryRepository.workspaces();
    if (first) return first;
    this.accountRepository.add({ id: OWNER, name: founder });
    const organization = { id: newId() };
    const workspace = { id: newId(), organization: organization.id, members: [{ id: OWNER, manages: true }] };
    this.directoryRepository.addOrganization(organization);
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

const told = ({ id, name, folder, private: closed }: Project, standing: Standing): ProjectResponse => ({
  id,
  name,
  private: closed,
  locked: settles(standing) ? undefined : LOCKED,
  problem: existsSync(folder) ? undefined : '폴더가 없어졌어요. 옮겼으면 옮긴 폴더를 열어요.',
});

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
