/** 원격 설정이 알려 주는 플래그의 값이에요. `partial`은 조건이나 비율에 따라 일부에게만 켜진 것이에요. */
export const REMOTE_FLAG_STATES = ['on', 'off', 'partial'] as const;

/** 화면에 보이는 플래그의 상태예요. 원격에 키가 없으면 `missing`, 원격을 잇지 않았거나 읽지 못했으면 `unknown`이에요. */
export const FLAG_STATES = [...REMOTE_FLAG_STATES, 'missing', 'unknown'] as const;
