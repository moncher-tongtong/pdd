import { ToggleRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { UI } from '@/shared/config/ui';
import { ListSection } from '@/shared/ui/panel';
import type { MapView, State } from '../model/types';
import { StateIcon } from './StateIcon';

type Rule = MapView['rules'][number];

/** 상태를 아이콘과 글자로 적어요. */
export function StateBadge({ state }: { state: State }) {
  return (
    <span className={`chip s-${state}`}>
      <StateIcon state={state} size={13} />
      {UI.states[state]}
    </span>
  );
}

function RuleItem({ rule }: { rule: Rule }) {
  return (
    <li>
      <StateIcon state={rule.state} size={15} strokeWidth={2} />
      <span className="panel-grow">{rule.text}</span>
      <span className={`panel-side s-${rule.state}`}>{UI.states[rule.state]}</span>
    </li>
  );
}

/** 규칙을 지켜지는지와 함께 적어요. more는 규칙 뒤에 이어 적을 것이에요. */
export function RuleList({ rules, more = [] }: { rules: Rule[]; more?: ReactNode[] }) {
  return (
    <ListSection
      title={UI.rules}
      items={[...rules.map((rule) => <RuleItem key={rule.id} rule={rule} />), ...more]}
    />
  );
}

/** 이것을 거두는 플래그예요. */
export function Flags({ flags = [] }: { flags?: string[] }) {
  return flags.map((flag) => (
    <span key={flag} className="chip" title={UI.switch}>
      <ToggleRight size={13} />
      <code>{flag}</code>
    </span>
  ));
}
