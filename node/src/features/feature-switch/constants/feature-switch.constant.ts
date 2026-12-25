/** 운영자가 모두에게나 조직마다 끄고 켤 수 있는 기능이에요. `off`는 꺼 둔 동안 고객의 화면에 보여 줄 까닭이에요. */
export const SWITCHES = {
  build: {
    label: 'AI 구현',
    guide: '확정한 PRD를 AI가 구현하고 main에 합쳐요.',
    off: '서비스 운영자가 AI 구현을 잠시 꺼 뒀어요. 다시 켜지면 구현할 수 있어요.',
  },
  codex: {
    label: 'Codex',
    guide: '프로젝트에서 사용할 에이전트로 Codex를 고를 수 있어요.',
    off: '서비스 운영자가 Codex를 잠시 꺼 뒀어요. 다른 에이전트를 골라 주세요.',
  },
  signals: {
    label: '플래그 상태와 지표 보기',
    guide: '맵에 플래그의 상태와 이벤트의 지표를 보여 줘요.',
    off: '서비스 운영자가 플래그 상태와 지표 보기를 잠시 꺼 뒀어요. 앱의 플래그는 그대로예요.',
  },
} as const satisfies Record<string, { label: string; guide: string; off: string }>;
