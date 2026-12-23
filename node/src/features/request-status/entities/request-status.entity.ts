import type { ACTIONS, GROUPS, PHASES, TONES } from '../constants/request-status.constant.js';

export type Phase = (typeof PHASES)[number];
export type Group = (typeof GROUPS)[number];
export type Tone = (typeof TONES)[number];
export type Action = (typeof ACTIONS)[number];
