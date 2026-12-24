import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

export const OPERATOR_COOKIE = 'pdd_operator';
/** GitHub에 다녀오는 동안만 둬요. 쿠키는 포트를 가리지 않아서 고객이 로그인할 때 쓰는 것과 이름이 달라요. */
export const OPERATOR_SIGN_IN_COOKIE = 'pdd_operator_sign_in';

export const OPERATOR_SECONDS = 12 * 60 * 60;

export const AUDIT_ACTIONS = [
  'organization.suspend',
  'organization.restore',
  'organization.delete',
  'person.suspend',
  'person.restore',
  'person.delete',
  'switch.set',
] as const;

/** 한 번에 내놓는 기록의 수예요. */
export const AUDIT_COUNT = 200;

export const ADMIN_SPECS: Specs = {
  suspension: { suspended: { type: 'boolean', required: true }, reason: text },
  organizationDeletion: { name: text, reason: text },
  personDeletion: { login: text, reason: text },
  switch: { isOn: { type: 'boolean', required: true }, reason: text },
  organizationSwitch: { isOn: { type: 'boolean', required: true, nullable: true }, reason: text },
};
