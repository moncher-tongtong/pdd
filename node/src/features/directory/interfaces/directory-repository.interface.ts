import type { Observable } from 'rxjs';
import type { OldTeam, Organization, Project, Workspace } from '../entities/directory.entity.js';

/** 조직부터 프로젝트까지와, 누가 어디에 들어가는지를 둬요. */
export abstract class DirectoryRepository {
  /** 여기에 둔 것이나 사람과 팀이 바뀌면 알려요. */
  abstract readonly changes: Observable<void>;
  /** 하나라도 실패하면 모두 없던 일로 해요. */
  abstract atomically<Result>(work: () => Result): Result;
  abstract organizations(): Organization[];
  /** 이미 있으면 이름을 지금 것으로 바꿔요. */
  abstract keepOrganization(organization: Organization): void;
  abstract workspaces(): Workspace[];
  /** 그 프로젝트가 있는 워크스페이스예요. */
  abstract workspaceOf(project: string): Workspace;
  /** 이미 있으면 이름과 사람을 지금 것으로 바꿔요. */
  abstract keepWorkspace(workspace: Workspace): void;
  /** 보관한 것까지예요. */
  abstract projects(): Project[];
  /** 이미 있으면 지금 것으로 바꿔요. */
  abstract keepProject(project: Project): void;
  /** 팀이나 워크스페이스 가운데 한 곳에라도 들어가 있는지예요. */
  abstract isSeated(person: string): boolean;
  /** 앞사람이 들어간 자리를 모두 뒷사람에게 줘요. 뒷사람이 이미 있던 곳은 두 자리를 합쳐요. */
  abstract handOver(from: string, to: string): void;
  /** 그 폴더에 서버가 프로젝트마다 따로 뜨던 때의 데이터가 있을 때만 있어요. */
  abstract oldTeam(data: string): OldTeam | undefined;
}
