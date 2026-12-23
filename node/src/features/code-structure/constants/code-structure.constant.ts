import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

export const NODE_KINDS = ['entry', 'screen', 'overlay', 'element', 'process', 'store', 'external'] as const;
export const LINK_KINDS = ['navigate', 'trigger', 'data'] as const;
export const OUTCOMES = ['passed', 'failed', 'skipped'] as const;

/** 멈춘 스캐너를 이만큼 있다가 다시 띄워요. */
export const RESCAN_MILLISECONDS = 10_000;

/** 스캐너와 약속한 구조의 모양이에요. */
export const CODE_STRUCTURE_SPECS: Specs = {
  structure: {
    nodes: { type: 'list', of: 'found', low: 0, required: true },
    links: { type: 'list', of: 'foundLink', low: 0, required: true },
    tests: { type: 'texts', required: true, low: 0 },
    results: { type: 'object', of: 'results' },
    flags: { type: 'list', of: 'signal', low: 0 },
    events: { type: 'list', of: 'signal', low: 0 },
  },
  found: {
    anchor: text,
    kind: { type: 'choice', required: true, choices: NODE_KINDS },
    name: text,
    parent: { type: 'text' },
    flags: { type: 'texts' },
    events: { type: 'texts' },
  },
  foundLink: {
    from: text,
    to: text,
    kind: { type: 'choice', required: true, choices: LINK_KINDS },
    when: { type: 'text' },
  },
  signal: {
    name: text,
    key: text,
    uses: { type: 'list', of: 'place', low: 0, required: true },
  },
  place: {
    file: text,
    line: { type: 'number', required: true },
  },
  results: {
    ranAt: { type: 'seconds', required: true },
    outcomes: { type: 'outcomes', required: true, choices: OUTCOMES },
  },
};
