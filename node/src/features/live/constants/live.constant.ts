/**
 * 화면이 무엇을 다시 받아야 하는지예요. 어느 것이 바뀌었는지는 싣지 않아요.
 *
 * `reply`는 에이전트가 쓰던 답이 길어진 것이고, 답을 시작하거나 마치면 `chat`이에요.
 * `mute`는 누가 이 프로젝트의 알림을 끄거나 켠 것이에요.
 */
export const TOPICS = [
  'map',
  'idea',
  'request',
  'chat',
  'reply',
  'prd',
  'task',
  'build',
  'team',
  'mute',
] as const;

/** 답을 쓰는 동안처럼 잇달아 바뀔 때, 같은 주제는 이 시간에 한 번만 알려요. */
export const TOPIC_MILLISECONDS = 100;

/** 바뀐 것이 없어도 이 간격으로 보내서, 받는 쪽이 끊긴 것을 알아채게 해요. */
export const BEAT_MILLISECONDS = 15_000;
