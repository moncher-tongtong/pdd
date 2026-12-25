import { id, list, text } from '../../../utils/shape.util.js';
import type { Field, Specs } from '../../../utils/shape.util.js';
import type { Policy } from '../entities/team.entity.js';

/** 조직이 맡을 사람을 정하고, 조직의 모든 프로젝트에 있는 역할이에요. */
export const CHIEFS = [
  { id: 'ceo', label: 'CEO' },
  { id: 'cto', label: 'CTO' },
  { id: 'cfo', label: 'CFO' },
] as const;

const TECH = 'tech';
const FINANCE = 'finance';

/** 앱의 서버 구성은 다달이 돈이 나가서, 이 결정들을 맡은 역할이 함께 확정해요. */
export const HOSTING_TOPICS = [TECH, FINANCE];

/** 처음부터 역할에게 넘기는 결정이에요. `when`은 에이전트가 읽고 넘길지 정해요. */
export const FIRST_POLICIES: Policy[] = [
  {
    id: 'business',
    label: '비즈니스',
    when: '제품이 누구를 위한 것인지 바꾸는 것, 계약이나 법과 관련된 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것',
    needs: [{ role: 'ceo', count: 1 }],
  },
  {
    id: TECH,
    label: '기술',
    when: '나중에 되돌리기 어려운 저장 방식이나 구조, 새로 쓰는 외부 서비스, 보안과 개인 정보',
    needs: [{ role: 'cto', count: 1 }],
  },
  {
    id: FINANCE,
    label: '재무',
    when: '사용자에게 돈을 받을지와 그 가격, 매달 나가거나 한 번에 크게 쓰는 비용',
    needs: [{ role: 'cfo', count: 1 }],
  },
];

/**
 * 새로 초대한 사람이 무엇이 되는지예요.
 *
 * - `member`: 워크스페이스의 구성원도 돼요.
 * - `guest`: 이 프로젝트만 보는 게스트가 돼요.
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
