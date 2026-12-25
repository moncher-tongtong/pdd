import { id, list, text } from '../../../utils/shape.util.js';
import type { Field, Specs } from '../../../utils/shape.util.js';

/** 앱의 서버 구성도 이 결정을 맡은 역할이 확정해요. */
export const TECH = 'tech';

/** 처음부터 역할에게 넘기는 결정이에요. `when`은 에이전트가 읽고 넘길지 정해요. */
export const FIRST_POLICIES = [
  {
    id: 'business',
    label: '비즈니스',
    when: '돈을 받거나 쓰는 것, 계약이나 법에 걸리는 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것',
  },
  {
    id: TECH,
    label: '기술',
    when: '나중에 되돌리기 어려운 저장 방식이나 구조, 새로 들이는 바깥 서비스, 보안과 개인 정보',
  },
] as const;

/**
 * 새로 초대한 사람이 무엇이 되는지예요.
 *
 * - `member`: 워크스페이스의 구성원도 돼요.
 * - `guest`: 이 프로젝트만 보는 손님이 돼요.
 * - `choice`: 구성원이 되고, 이 프로젝트만 보게 고를 수도 있어요.
 */
export const NEWCOMERS = ['member', 'guest', 'choice'] as const;

const flag: Field = { type: 'boolean', required: true };
const ids: Field = { type: 'ids', low: 0, required: true };

export const TEAM_SPECS: Specs = {
  role: { label: text },
  member: { name: text, roles: ids, manages: flag, guest: { type: 'boolean' } },
  seat: { roles: ids, manages: flag },
  policy: { label: text, when: text, needs: list('need', 0, true) },
  quorum: { count: { type: 'number', required: true } },
  need: { role: id, count: { type: 'number', required: true } },
};
