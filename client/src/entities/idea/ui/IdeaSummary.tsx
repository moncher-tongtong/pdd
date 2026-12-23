import { UI } from '@/shared/config/ui';
import { ListSection, Section } from '@/shared/ui/panel';
import type { Idea } from '../model/types';

const item = (text: string) => <li key={text}>{text}</li>;

export function IdeaSummary({ summary }: { summary: NonNullable<Idea['summary']> }) {
  const { problem, proposal, effect, agreed, open } = summary;
  return (
    <>
      {problem && <Section title={UI.idea.problem}>{problem}</Section>}
      <Section title={UI.idea.proposal}>{proposal}</Section>
      {effect && <Section title={UI.idea.effect}>{effect}</Section>}
      <ListSection title={UI.idea.agreed} items={agreed.map(item)} />
      <ListSection title={UI.idea.open} items={open.map(item)} />
    </>
  );
}
