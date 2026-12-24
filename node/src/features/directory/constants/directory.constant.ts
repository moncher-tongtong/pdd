import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

export const GRADES = ['manager', 'member'] as const;

export const DIRECTORY_SPECS: Specs = {
  folder: { folder: text },
  project: { name: text, private: { type: 'boolean', required: true } },
};
