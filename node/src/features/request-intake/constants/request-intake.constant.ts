import { PLACE_SPEC } from '../../product-definition/constants/product-definition.constant.js';
import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

export const INTAKE_SPECS: Specs = {
  work: { label: text, body: text, figma: { type: 'figma' }, place: { type: 'object', of: 'place' } },
  place: PLACE_SPEC,
};
