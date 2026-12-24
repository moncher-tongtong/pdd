export interface ProjectResponse {
  id: string;
  name: string;
  /** 초대한 사람만 있는 줄 아는지예요. 아니면 워크스페이스의 구성원이 보고 들어와요. */
  private: boolean;
  /** 이름과 누가 볼 수 있는지를 내가 바꿀 수 없는 까닭이에요. */
  locked?: string;
  /** 지금 이 프로젝트로 일할 수 없는 까닭이에요. */
  problem?: string;
}

export interface WorkspaceResponse {
  id: string;
  title: string;
  /** 내가 들어간 프로젝트예요. */
  projects: ProjectResponse[];
  /** 새로 들어가거나 관리자로 들어갈 수 있는 프로젝트의 수예요. */
  open: number;
  /** 워크스페이스에는 없고 초대받은 프로젝트만 보는지예요. */
  guest: boolean;
}

export interface DirectoryResponse {
  workspaces: WorkspaceResponse[];
  /** 볼 수 있는 프로젝트가 하나뿐이고 거기에 들어가 있으면 그 프로젝트의 id예요. 고르게 하지 않고 바로 열어요. */
  only?: string;
}
