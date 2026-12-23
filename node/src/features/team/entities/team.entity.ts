import type { TASK_KINDS } from '../constants/team.constant.js';

export type TaskKind = (typeof TASK_KINDS)[number];

export interface Role {
  id: string;
  label: string;
}

export interface Member {
  id: string;
  name: string;
  /** 로그인이 생기면 이 주소로 누구인지 알아봐요. */
  email?: string;
  /** 맡은 역할의 id예요. */
  roles: string[];
}

/** 이 역할을 맡은 사람 가운데 `count`명이 결정해야 해요. */
export interface Need {
  role: string;
  count: number;
}

/** `needs`를 모두 채워야 결정이 끝나요. */
export interface Policy {
  kind: TaskKind;
  needs: Need[];
}

export interface Team {
  roles: Role[];
  members: Member[];
  policies: Policy[];
  /** 아이디어에 참여자가 이만큼 모여야 컨펌할 수 있어요. */
  ideaQuorum: number;
}
