import { isAbsolute, relative } from 'node:path';
import type { BuildStep } from '../../features/request-build/entities/request-build.entity.js';

/** 까닭으로 보여 줄 만큼만 남기는 출력의 끝부분이에요. */
const TAIL = 1500;

export type Step = Omit<BuildStep, 'at'>;

export const failed = (output: string): Step => ({ kind: 'failed', text: output.slice(-TAIL).trim() });

/** 사본 안의 파일은 사본에서 본 자리로 적어요. */
export const inside = (folder: string, path: string): string =>
  isAbsolute(path) ? relative(folder, path) : path;
