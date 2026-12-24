import type { Person } from '../../account/entities/account.entity.js';

export interface Role {
  id: string;
  label: string;
}

export interface Member extends Person {
  /** 맡은 역할의 id예요. */
  roles: string[];
}

/** 이 역할을 맡은 사람 가운데 `count`명이 결정해야 해요. */
export interface Need {
  role: string;
  count: number;
}

/** 대화하는 사람끼리 정하지 않고 역할에게 넘기는 결정이에요. `needs`를 모두 채워야 끝나요. */
export interface Policy {
  id: string;
  label: string;
  /** 어떤 물음이 여기에 들어가는지예요. 에이전트가 읽고 넘길지 정해요. */
  when: string;
  needs: Need[];
}

export interface Team {
  roles: Role[];
  members: Member[];
  policies: Policy[];
  /** 참여자가 이만큼 모여야 아이디어를 컨펌하고, 바로 시작한 작업을 확정할 수 있어요. */
  ideaQuorum: number;
}
