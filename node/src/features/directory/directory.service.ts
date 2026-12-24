import { randomUUID } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { userInfo } from 'node:os';
import { basename, join } from 'node:path';
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { HttpException } from '@nestjs/common';
import { Place, Root } from '../../place.js';
import { AccountRepository } from '../account/interfaces/account-repository.interface.js';
import { FIRST_POLICIES, OWNER } from '../team/constants/team.constant.js';
import type { Need, Policy, Team } from '../team/entities/team.entity.js';
import { TeamRepository } from '../team/interfaces/team-repository.interface.js';
import { foundedBy } from '../team/team.service.js';
import type { OldTeam, Project, Workspace } from './entities/directory.entity.js';
import { DirectoryRepository } from './interfaces/directory-repository.interface.js';
import type { DirectoryResponse } from './interfaces/directory-response.interface.js';

const newId = (): string => randomUUID().slice(0, 8);

/** 서버가 어떤 프로젝트를 맡고, 누가 어디에 들어가는지 정해요. */
@Injectable()
export class DirectoryService {
  constructor(
    private readonly directoryRepository: DirectoryRepository,
    private readonly teamRepository: TeamRepository,
    private readonly accountRepository: AccountRepository,
    private readonly root: Root,
  ) {}

  find(person: string): DirectoryResponse {
    const projects = this.directoryRepository.projects().filter(({ id }) => this.isInside(id, person));
    return { projects: projects.map(({ id, name }) => ({ id, name })) };
  }

  place(id: string): Place | undefined {
    const project = this.directoryRepository.projects().find((project) => project.id === id);
    return project && new Place(id, project.folder, join(this.root.path, project.data));
  }

  /** 이 사람이 프로젝트의 것을 볼 수 없는 까닭이에요. 들어가지 않은 프로젝트는 없는 프로젝트와 똑같이 답해요. */
  refusal(project: string, person: string | undefined): HttpException | undefined {
    if (!person) return new UnauthorizedException('로그인해야 해요.');
    if (this.place(project) && this.isInside(project, person)) return undefined;
    return new NotFoundException('없는 프로젝트예요.');
  }

  /** 폴더를 맡아요. 이미 맡은 폴더면 그대로 돌려주고, 맡은 폴더가 옮겨졌으면 자리만 고쳐요. */
  register(folder: string): Place {
    const at = realpathSync.native(folder);
    const { id, data } = this.directoryRepository.atomically(() => {
      const projects = this.directoryRepository.projects();
      const known = projects.find((project) => project.folder === at);
      if (known) return known;
      const moved = projects.find(
        (project) => basename(project.folder) === basename(at) && !existsSync(project.folder),
      );
      if (!moved) return this.founded(at, projects);
      this.directoryRepository.keepProject({ ...moved, folder: at });
      return moved;
    });
    return new Place(id, at, join(this.root.path, data));
  }

  private isInside(project: string, person: string): boolean {
    return this.teamRepository.latest(project).members.some(({ id }) => id === person);
  }

  /** 묻지 않고 만든 프로젝트라서 초대한 사람만 알아요. 서버가 프로젝트마다 따로 뜨던 때의 데이터가 있으면 이어받아요. */
  private founded(folder: string, projects: Project[]): Project {
    const id = newId();
    const name = basename(folder).normalize('NFC');
    const isTaken = projects.some(({ data }) => data.toLowerCase() === name.toLowerCase());
    const data = isTaken ? id : name;
    const old = this.directoryRepository.oldTeam(data);
    const founder = old?.team.members.find((member) => member.id === OWNER)?.name ?? userInfo().username;
    const project = { id, workspace: this.workspace(founder).id, name, folder, data, private: true };
    this.directoryRepository.keepProject(project);
    const team = foundedBy(this.accountRepository.person(OWNER)!);
    this.teamRepository.add(id, old ? { ...team, ...old.team, policies: handedOver(old.team) } : team, OWNER);
    if (old) this.adopt(old);
    return project;
  }

  /** 처음 맡을 때 서버를 띄운 사람과 그 사람의 워크스페이스를 만들어요. */
  private workspace(founder: string): Workspace {
    const [first] = this.directoryRepository.workspaces();
    if (first) return first;
    this.accountRepository.add({ id: OWNER, name: founder });
    const organization = { id: newId() };
    const workspace = { id: newId(), organization: organization.id, members: [{ id: OWNER, manages: true }] };
    this.directoryRepository.addOrganization(organization);
    this.directoryRepository.addWorkspace(workspace);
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

/** 역할이 PRD를 확정하던 때의 팀이면 그 역할에게 처음 정해 둔 결정을 모두 맡겨요. */
function handedOver({ policies }: Team): Policy[] {
  const old = (policies as { kind?: string; needs: Need[] }[]).find(({ kind }) => kind === 'prd');
  return old ? FIRST_POLICIES.map((policy) => ({ ...policy, needs: old.needs })) : policies;
}
