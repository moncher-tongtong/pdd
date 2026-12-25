import type { Project } from '../entities/directory.entity.js';

export interface DestinationResponse {
  id: string;
  title: string;
}

export interface ProjectMacResponse {
  id: string;
  name: string;
  /** Mac을 이은 사람의 이름이에요. */
  owner: string;
  /** 내 Mac인지예요. */
  mine: boolean;
  /** Nod가 켜져 있어서 지금 일할 수 있는지예요. */
  online: boolean;
  /** 켜져 있지만 이 프로젝트의 일을 하지 못하는 까닭이에요. */
  problem?: string;
}

/** 앱 저장소의 CI가 기능 맵을 보내는지예요. */
export interface MapSyncResponse {
  /** 마지막으로 받은 때예요. 1970년부터 센 초예요. 연결하지 않았으면 없어요. */
  syncedAt?: number;
  /** 연결되지 않았으면 그렇다는 것과 어떻게 연결하는지예요. */
  problem?: string;
  /** 연결하려고 저장소에 넣을 파일이에요. 앱이 GitHub에 없으면 넣을 곳이 없어서 없어요. */
  workflow?: { path: string; text: string };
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
  /** 내가 Mac을 잇거나 끊을 수 있는지예요. */
  linkable: boolean;
  /** 내가 이 프로젝트를 옮길 수 있는 다른 워크스페이스예요. */
  destinations: DestinationResponse[];
  /** 내가 이 프로젝트의 알림을 껐는지예요. */
  muted: boolean;
  /** 이 프로젝트의 일을 하는 Mac이에요. 잇지 않았거나, 이은 사람이 프로젝트에서 나갔으면 없어요. */
  mac?: ProjectMacResponse;
  /** 앱이 GitHub에 있어서, 사람마다 자기 Mac에서 AI에게 일을 시키는지예요. */
  individual: boolean;
  /** 내가 시킨 일을 하는 Mac이에요. 앱이 GitHub에 있으면 내가 이은 내 Mac이고, 아니면 프로젝트의 Mac이에요. */
  myMac?: ProjectMacResponse;
  mapSync: MapSyncResponse;
}

export type ArchivedProjectResponse = Pick<Project, 'id' | 'name'>;

export interface WorkspaceResponse {
  id: string;
  title: string;
  /** 프로젝트를 오가는 화면을 보일지예요. 갈 곳이 프로젝트 하나뿐이고 되살릴 것도 없는 손님에게는 워크스페이스를 드러내지 않아요. */
  showsProjects: boolean;
  /** 내가 들어간 프로젝트예요. */
  projects: ProjectResponse[];
  /** 둘러보면 새로 들어가거나 관리자로 들어가거나 되살릴 프로젝트가 있는지예요. */
  browsable: boolean;
  /** 보관한 것 가운데 내가 되살릴 수 있는 프로젝트예요. */
  archived: ArchivedProjectResponse[];
  /** 워크스페이스에는 없고 초대받은 프로젝트만 보는지예요. */
  guest: boolean;
}

export interface DirectoryOrganizationResponse {
  id: string;
  title: string;
  /** 내가 이 조직의 이름과 사람을 정하고 워크스페이스를 만들 수 있는지예요. 지금 쓸 수 없는 조직이면 관리자도 할 수 없어요. */
  manages: boolean;
  /** 이 조직에서 내가 있는 줄 아는 워크스페이스예요. */
  workspaces: WorkspaceResponse[];
  /** 지금 이 조직을 쓸 수 없는 까닭이에요. 있으면 워크스페이스는 비어 있어요. */
  problem?: string;
}

export interface DirectoryResponse {
  organizations: DirectoryOrganizationResponse[];
  /** 갈 수 있는 곳이 들어가 있는 프로젝트 하나뿐이면 그 프로젝트의 id예요. 고르게 하지 않고 바로 열어요. */
  only?: string;
}
