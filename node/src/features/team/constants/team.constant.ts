import { id, list, text } from '../../../utils/shape.util.js';
import type { Field, Specs } from '../../../utils/shape.util.js';

/** 사람이 결정해야 다음으로 가는 자리예요. 에이전트가 멈추는 코드가 생길 때 여기에 더해요. */
export const TASK_KINDS = ['prd'] as const;

/** 서버를 띄운 사람이에요. 로그인이 없어서 지금은 이 사람만 서버를 쓸 수 있어요. */
export const OWNER = 'owner';

const ids: Field = { type: 'ids', low: 0, required: true };

export const TEAM_SPECS: Specs = {
  role: { label: text },
  member: { name: text, email: { type: 'text' }, roles: ids },
  policy: { needs: list('need', 1, true) },
  quorum: { count: { type: 'number', required: true } },
  need: { role: id, count: { type: 'number', required: true } },
};
