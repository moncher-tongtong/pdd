import { UI } from '@/shared/config/ui';
import { Section } from '@/shared/ui/panel';
import type { Idea } from '../model/types';

export function IdeaSummary({ summary }: { summary: NonNullable<Idea['summary']> }) {
  const { problem, proposal, effect } = summary;
  return (
    <>
      {problem && <Section title={UI.idea.problem}>{problem}</Section>}
      <Section title={UI.idea.proposal}>{proposal}</Section>
      {effect && <Section title={UI.idea.effect}>{effect}</Section>}
    </>
  );
}
