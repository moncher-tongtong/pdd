import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

export const ORGANIZATION_SPECS: Specs = {
  organization: { name: text },
  seat: { manages: { type: 'boolean', required: true } },
};
