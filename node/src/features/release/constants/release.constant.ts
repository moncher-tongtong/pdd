import { text } from '../../../utils/shape.util.js';
import type { Specs } from '../../../utils/shape.util.js';

/**
 * - `serving`: 앱이 부를 서버를 먼저 띄워요. 심사하는 사람도 새 서버를 써요.
 * - `uploading`: 이은 Mac에서 앱을 빌드해 올려요.
 * - `processing`: Apple이 올린 빌드를 처리하기를 기다렸다가 심사에 내요.
 * - `reviewing`: 심사에 냈어요. 통과하면 저절로 App Store에 나가요.
 */
export const RELEASE_STAGES = ['serving', 'uploading', 'processing', 'reviewing'] as const;

/** 심사에 내 달라고 했을 때의 답이에요. `broken`이면 새로 빌드해서 올려야 해요. */
export const SUBMISSIONS = ['processing', 'broken', 'submitted'] as const;

/**
 * - `app`: 앱을 심사에 내요. 앱이 부르는 서버도 함께 나가요.
 * - `server`: 서버만 바뀌어서 심사 없이 바로 나가요.
 */
export const RELEASE_LANES = ['app', 'server'] as const;

/** App Store에 나갔거나 나갔던 버전이에요. */
export const OUT_STATES = ['READY_FOR_DISTRIBUTION', 'REPLACED_WITH_NEW_VERSION'];

/** 심사에 내기 전이라 빌드를 바꿀 수 있는 버전이에요. */
export const DRAFT_STATES = ['PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW'];

/** 심사에서 돌아와서 고쳐 내야 하는 버전이에요. */
export const RETURNED: Record<string, string> = {
  REJECTED: '심사에서 반려됐어요. 이유는 App Store Connect의 앱 심사에서 확인해 주세요.',
  METADATA_REJECTED: '스토어에 입력한 정보가 반려됐어요. App Store Connect에서 수정한 뒤 다시 제출해 주세요.',
  INVALID_BINARY:
    '업로드한 앱을 Apple이 거부했어요. 이유는 Apple이 개발자 계정에 보낸 메일에서 확인해 주세요.',
  DEVELOPER_REJECTED: 'App Store Connect에서 심사 제출을 취소했어요.',
};

export const STATE_LABELS: Record<string, string> = {
  PREPARE_FOR_SUBMISSION: '제출 준비 중',
  READY_FOR_REVIEW: '제출 준비됨',
  WAITING_FOR_REVIEW: '심사 대기 중',
  IN_REVIEW: '심사 중',
  ACCEPTED: '심사 통과',
  PENDING_DEVELOPER_RELEASE: 'App Store Connect에서 출시해야 함',
  PENDING_APPLE_RELEASE: 'Apple의 출시를 기다리는 중',
  PROCESSING_FOR_DISTRIBUTION: '출시하는 중',
  READY_FOR_DISTRIBUTION: '출시됨',
  REPLACED_WITH_NEW_VERSION: '새 버전으로 대체됨',
  WAITING_FOR_EXPORT_COMPLIANCE: '수출 규정 확인을 기다리는 중',
  REJECTED: '반려됨',
  METADATA_REJECTED: '스토어 정보 반려됨',
  INVALID_BINARY: '빌드 거부됨',
  DEVELOPER_REJECTED: '제출 취소됨',
};

/** App Store Connect를 다시 보는 간격이에요. */
export const WATCH_MILLISECONDS = 60_000;

/** 심사에 낸 뒤 App Store Connect의 상태가 따라올 때까지 기다리는 시간이에요. 그 전에는 앞서 반려된 상태가 보여요. */
export const SETTLE_SECONDS = 5 * 60;

/** Apple이 올린 빌드를 받지 않으면 목록에 나오지 않기도 해서, 이보다 오래 걸리면 멈춰요. */
export const PROCESS_SECONDS = 2 * 60 * 60;

/** App Store Connect가 만든 열쇠의 ID예요. */
export const KEY_ID = /^[A-Z0-9]{8,20}$/;

/** Fly.io에서 조직을 가리키는 짧은 이름이에요. */
export const ORG = /^[a-z0-9][a-z0-9-]*$/;

/** 앱의 서버마다 새로 짓는 이름이에요. Fly.io의 모든 앱과 겹치지 않아야 해요. */
export const HOST_APP = /^app-[0-9a-f]{16}$/;
export const HOST_URL = /^https:\/\/app-[0-9a-f]{16}\.fly\.dev$/;

export const RELEASE_SPECS: Specs = {
  key: { issuer: text, key: text, secret: text },
  host: { org: text, token: text },
  setting: { app: text, notes: text, exempt: { type: 'boolean', required: true } },
};
