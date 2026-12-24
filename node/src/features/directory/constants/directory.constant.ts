import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

export const GRADES = ['manager', 'member'] as const;

export const DIRECTORY_SPECS: Specs = {
  folder: {
    folder: text,
    workspace: { type: 'text' },
    name: { type: 'text' },
    private: { type: 'boolean' },
  },
  project: { name: text, private: { type: 'boolean', required: true } },
  move: { workspace: text },
};
