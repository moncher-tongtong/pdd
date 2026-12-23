import { id, list, text } from '../../../utils/shape.util.js';
import type { Field, Specs } from '../../../utils/shape.util.js';

/** 처음부터 역할에게 넘기는 결정이에요. `when`은 에이전트가 읽고 넘길지 정해요. */
export const FIRST_POLICIES = [
  {
    id: 'business',
    label: '비즈니스',
    when: '돈을 받거나 쓰는 것, 계약이나 법에 걸리는 것, 이미 쓰는 사람에게 한 약속을 바꾸는 것',
  },
  {
    id: 'tech',
    label: '기술',
    when: '나중에 되돌리기 어려운 저장 방식이나 구조, 새로 들이는 바깥 서비스, 보안과 개인 정보',
  },
] as const;

/** 서버를 띄운 사람이에요. 로그인이 없어서 지금은 이 사람만 서버를 쓸 수 있어요. */
export const OWNER = 'owner';

const ids: Field = { type: 'ids', low: 0, required: true };

export const TEAM_SPECS: Specs = {
  role: { label: text },
  member: { name: text, email: { type: 'text' }, roles: ids },
  policy: { label: text, when: text, needs: list('need', 1, true) },
  quorum: { count: { type: 'number', required: true } },
  need: { role: id, count: { type: 'number', required: true } },
};
