import type { ReactNode } from 'react';
import { UI } from '@/shared/config/ui';
import { Row, Section } from '@/shared/ui/panel';
import type { MapView } from '../model/types';

type Rule = MapView['rules'][number];

function RuleItem({ rule }: { rule: Rule }) {
  return (
    <li>
      <span className={`fm-badge s-${rule.state}`}>{UI.states[rule.state]}</span>
      <span>{rule.text}</span>
    </li>
  );
}

/** 규칙을 지켜지는지와 함께 적어요. more는 규칙 뒤에 이어 적을 것이에요. */
export function RuleList({ rules, more = [] }: { rules: Rule[]; more?: ReactNode[] }) {
  return (
    <Section
      title={UI.rulesHere}
      items={[...rules.map((rule) => <RuleItem key={rule.id} rule={rule} />), ...more]}
    />
  );
}

export function Flags({ flags }: { flags?: string[] }) {
  return flags?.length ? <Row title={UI.flags} text={flags.join(', ')} /> : null;
}
