import { CircleCheck, CircleDashed, CircleQuestionMark, CircleX, Eye } from 'lucide-react';
import type { LucideIcon, LucideProps } from 'lucide-react';
import type { State } from '../model/types';

/** 색을 구분하지 못해도 읽을 수 있게 상태마다 모양이 달라요. */
const ICONS: Record<State, LucideIcon> = {
  fail: CircleX,
  unknown: CircleQuestionMark,
  none: CircleDashed,
  pass: CircleCheck,
  screen: Eye,
};

export function StateIcon({ state, ...rest }: { state: State } & LucideProps) {
  const Icon = ICONS[state];
  return <Icon className={`state-icon s-${state}`} size={12} strokeWidth={2.5} {...rest} />;
}
