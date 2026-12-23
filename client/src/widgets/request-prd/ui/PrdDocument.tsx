import type { Prd } from '@/entities/request-prd';
import { UI } from '@/shared/config/ui';
import { ListSection, Section } from '@/shared/ui/panel';

const item = (text: string) => <li key={text}>{text}</li>;

const answered = ({ question, answer }: { question: string; answer?: string }) => (
  <li key={question}>
    <div className="panel-grow">
      <p className="panel-muted">{question}</p>
      {answer}
    </div>
  </li>
);

/** PRD의 칸을 차례로 보여 줘요. 비어 있는 칸은 보이지 않아요. */
export function PrdDocument({ prd }: { prd: Prd }) {
  const { line, product, can, hypothesis, rules, screens, excluded, events, uncounted, decided, asks } = prd;
  return (
    <>
      {product && (
        <Section title={UI.sorts.product}>
          {line && `${line.label} › `}
          {product.label}
        </Section>
      )}
      {can && <Section title={UI.prd.can}>{can}</Section>}
      {hypothesis && <Section title={UI.hypothesis}>{hypothesis}</Section>}
      <ListSection
        title={UI.rules}
        items={rules.map(({ id, text, check }) => (
          <li key={id}>
            <span className="panel-grow">{text}</span>
            <span className="panel-side">{UI.prd.checks[check]}</span>
          </li>
        ))}
      />
      <ListSection
        title={UI.sorts.screen}
        items={screens.map(({ label, place, states }) => (
          <li key={label}>
            <div className="panel-grow">
              <strong>{label}</strong> {place}
              {states.map((state) => (
                <p key={state} className="panel-muted">
                  {state}
                </p>
              ))}
            </div>
          </li>
        ))}
      />
      <ListSection title={UI.prd.excluded} items={excluded.map(item)} />
      <ListSection title={UI.prd.events} items={events.map(item)} />
      {!events.length && uncounted && <Section title={UI.prd.uncounted}>{uncounted}</Section>}
      <ListSection title={UI.prd.decided} items={decided.map(answered)} />
      <ListSection title={UI.prd.answered} items={asks.filter(({ answer }) => answer).map(answered)} />
    </>
  );
}
