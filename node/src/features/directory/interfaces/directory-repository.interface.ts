import type { Observable } from 'rxjs';
import type { Organization, Project, Workspace } from '../entities/directory.entity.js';

/**
 * 조직부터 프로젝트까지와, 누가 어디에 들어가는지를 둬요.
 *
 * 한 서버에 여러 조직이 있어서 모두 내놓는 방법은 없어요. id나 사람, 바로 위의 것으로만 찾아요.
 */
export abstract class DirectoryRepository {
  /** 여기에 둔 것이나 사람과 팀이 바뀌면 그 조직의 id를 알려요. */
  abstract readonly changes: Observable<string>;
  /** 하나라도 실패하면 모두 없던 일로 해요. */
  abstract atomically<Result>(work: () => Result): Result;
  /** 어느 조직에든 들어가 있는지예요. */
  abstract isSeated(person: string): boolean;
  /** 앞사람이 들어간 자리를 모두 뒷사람에게 줘요. 뒷사람이 이미 있던 곳은 두 자리를 합쳐요. */
  abstract handOver(from: string, to: string): void;

  abstract organization(id: string): Organization | undefined;
  /** 이 사람이 다루거나, 워크스페이스나 프로젝트에 들어가 있는 조직이에요. */
  abstract organizationsOf(person: string): Organization[];
  abstract addOrganization(organization: Organization): void;
  abstract keepOrganization(organization: Organization): void;

  abstract workspace(id: string): Workspace | undefined;
  /** 그 프로젝트가 있는 워크스페이스예요. */
  abstract workspaceOf(project: string): Workspace;
  /** 이 사람이 구성원이나 관리자인 워크스페이스예요. */
  abstract workspacesOf(person: string): Workspace[];
  abstract workspacesIn(organization: string): Workspace[];
  abstract addWorkspace(workspace: Workspace): void;
  /** 이름과 사람을 지금 것으로 바꿔요. 다른 조직으로 옮기지는 않아요. */
  abstract keepWorkspace(workspace: Workspace): void;

  // 프로젝트는 모두 보관한 것까지예요.
  abstract project(id: string): Project | undefined;
  /** 이 폴더를 맡은 프로젝트예요. 폴더는 서버에서 한 프로젝트만 맡아서, 다른 조직의 것일 수도 있어요. */
  abstract projectAt(folder: string): Project | undefined;
  /** 이 사람이 들어간 프로젝트예요. */
  abstract projectsOf(person: string): Project[];
  abstract projectsIn(workspace: string): Project[];
  abstract addProject(project: Project): void;
  abstract keepProject(project: Project): void;
}
