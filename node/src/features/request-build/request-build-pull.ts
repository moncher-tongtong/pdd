import type { Prd } from '../request-prd/entities/request-prd.entity.js';
import type { PullText } from './interfaces/app-workspace.interface.js';

const CHECKED = { test: '테스트로 확인', screen: '사람이 화면에서 확인' };

/** 저장소를 보는 사람이 PRD를 열지 않고도 무엇을 왜 바꿨는지 알게 PR에 적는 글이에요. */
export function pullText(label: string, { can, hypothesis, rules, excluded, decided }: Prd): PullText {
  const parts: [string, string[]][] = [
    ['규칙', rules.map(({ text, check }) => `${text} (${CHECKED[check]})`)],
    ['그 밖에 정한 것', decided.map(({ question, answer }) => `${question} → ${answer}`)],
    ['이번에 하지 않는 것', excluded],
  ];
  const body = [
    can,
    hypothesis,
    ...parts
      .filter(([, items]) => items.length)
      .map(([title, items]) => `## ${title}\n\n${items.map((item) => `- ${item}`).join('\n')}`),
  ];
  // PRD에 적은 `@이름`이 GitHub의 모르는 사람을 부르지 않게 끊어요.
  return { title: label, body: body.filter(Boolean).join('\n\n').replaceAll('@', '@\u200b') };
}
