import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

export const FEATURE_PROPOSAL_SPECS: Specs = {
  proposal: {
    label: text,
    idea: text,
    figma: { type: 'text' },
    deployNow: { type: 'boolean', required: true },
  },
};
