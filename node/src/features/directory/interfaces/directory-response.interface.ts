/** 내가 들어간 프로젝트예요. */
export interface ProjectResponse {
  id: string;
  name: string;
}

export interface DirectoryResponse {
  projects: ProjectResponse[];
}
