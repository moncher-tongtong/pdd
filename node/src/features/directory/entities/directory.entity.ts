import type { Team } from '../../team/entities/team.entity.js';

/** 이름을 정하기 전에는 비어 있어요. */
export interface Organization {
  id: string;
  name?: string;
}

/** 한 조직 안에서 사람과 프로젝트를 모아 두는 곳이에요. */
export interface Workspace {
  id: string;
  organization: string;
  name?: string;
  members: { id: string; manages: boolean }[];
}

/** 자기 사람과 규칙, 데이터를 따로 가진 앱 저장소 하나예요. */
export interface Project {
  id: string;
  workspace: string;
  name: string;
  /** 앱 저장소의 절대 경로예요. */
  folder: string;
  /** 서버의 데이터 폴더 아래에 이 프로젝트의 것을 두는 폴더의 이름이에요. 프로젝트의 이름을 바꿔도 그대로예요. */
  dataName: string;
  /** 초대한 사람만 있는 줄 알아요. */
  private: boolean;
}

/** 서버가 프로젝트마다 따로 뜨던 때에 적어 둔 팀과 비밀번호예요. */
export interface OldTeam {
  team: Team;
  passwords: { person: string; password: string }[];
}
