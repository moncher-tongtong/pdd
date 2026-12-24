export interface ProjectResponse {
  id: string;
  name: string;
  /** 지금 이 프로젝트로 일할 수 없는 까닭이에요. */
  problem?: string;
}

export interface WorkspaceResponse {
  id: string;
  title: string;
  /** 내가 들어간 프로젝트예요. */
  projects: ProjectResponse[];
}

export interface DirectoryResponse {
  workspaces: WorkspaceResponse[];
  /** 들어간 프로젝트가 하나뿐이면 그 프로젝트의 id예요. 고르게 하지 않고 바로 열어요. */
  only?: string;
}
