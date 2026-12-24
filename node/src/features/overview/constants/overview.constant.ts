import { TOPICS } from '../../live/constants/live.constant.js';

/** `directory`는 어느 프로젝트의 것도 아닌, 조직부터 프로젝트까지의 목록이에요. */
export const OVERVIEW_TOPICS = [...TOPICS, 'directory'] as const;
