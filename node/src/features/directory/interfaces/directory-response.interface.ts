import type { Project } from '../entities/directory.entity.js';

export interface DestinationResponse {
  id: string;
  title: string;
}

export interface ProjectResponse {
  id: string;
  name: string;
  /** 초대한 사람만 있는 줄 아는지예요. 아니면 워크스페이스의 구성원이 보고 들어와요. */
  private: boolean;
  /** 이름과 누가 볼 수 있는지를 내가 바꿀 수 없는 까닭이에요. */
  locked?: string;
  /** 내가 보관할 수 있는지예요. */
  archivable: boolean;
  /** 내가 이 프로젝트를 옮길 수 있는 다른 워크스페이스예요. */
  destinations: DestinationResponse[];
  /** 내가 이 프로젝트의 알림을 껐는지예요. */
  muted: boolean;
  /** 지금 이 프로젝트로 일할 수 없는 까닭이에요. */
  problem?: string;
}

export type ArchivedProjectResponse = Pick<Project, 'id' | 'name'>;

export interface WorkspaceResponse {
  id: string;
  title: string;
  /** 프로젝트를 오가는 화면을 보일지예요. 프로젝트 하나만 쓰고 더 갈 곳도 되살릴 것도 없는 사람에게는 워크스페이스를 드러내지 않아요. */
  showsProjects: boolean;
  /** 내가 들어간 프로젝트예요. */
  projects: ProjectResponse[];
  /** 둘러보면 새로 들어가거나 관리자로 들어가거나 되살릴 프로젝트가 있는지예요. */
  browsable: boolean;
  /** 보관한 것 가운데 내가 되살릴 수 있는 프로젝트예요. */
  archived: ArchivedProjectResponse[];
  /** 워크스페이스에는 없고 초대받은 프로젝트만 보는지예요. */
  guest: boolean;
  /** 여기에 앱의 폴더를 열어 프로젝트를 더할 수 있는지예요. 서버를 띄운 사람만 더해요. */
  opensFolders: boolean;
}

export interface DirectoryOrganizationResponse {
  /** 내가 이름과 사람을 다루는 조직일 때만 있어요. */
  id?: string;
  title: string;
}

export interface NewWorkspaceResponse {
  /** 조직에 아직 이름이 없어서 조직의 이름도 함께 물어야 하는지예요. */
  asksOrganization: boolean;
}

export interface DirectoryResponse {
  /** 이름을 정하기 전에는 없어요. */
  organization?: DirectoryOrganizationResponse;
  /** 내가 워크스페이스를 만들 수 있을 때만 있어요. */
  newWorkspace?: NewWorkspaceResponse;
  workspaces: WorkspaceResponse[];
  /** 갈 수 있는 곳이 들어가 있는 프로젝트 하나뿐이면 그 프로젝트의 id예요. 고르게 하지 않고 바로 열어요. */
  only?: string;
}
