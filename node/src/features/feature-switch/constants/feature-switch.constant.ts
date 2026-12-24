/** 운영자가 모두에게나 조직마다 끄고 켤 수 있는 기능이에요. `off`는 꺼 둔 동안 고객의 화면에 보여 줄 까닭이에요. */
export const SWITCHES = {
  build: {
    label: 'AI 구현',
    guide: '확정한 PRD를 AI가 앱으로 만들고 main에 합쳐요.',
    off: '운영팀이 AI 구현을 잠시 꺼 뒀어요. 다시 켜지면 만들 수 있어요.',
  },
  codex: {
    label: 'Codex',
    guide: '프로젝트의 일을 맡길 에이전트로 Codex를 고를 수 있어요.',
    off: '운영팀이 Codex를 잠시 꺼 뒀어요. 다른 에이전트를 골라요.',
  },
  signals: {
    label: '플래그와 지표',
    guide: '맵에 플래그의 상태와 이벤트의 지표를 보여 줘요.',
    off: '운영팀이 플래그와 지표를 잠시 꺼 뒀어요.',
  },
} as const satisfies Record<string, { label: string; guide: string; off: string }>;
