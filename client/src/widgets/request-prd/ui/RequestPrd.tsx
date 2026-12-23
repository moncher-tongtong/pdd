import { useEffect } from 'react';
import { useChat } from '@/entities/request-chat';
import { usePrd } from '@/entities/request-prd';
import type { Prd } from '@/entities/request-prd';
import { usePostPrd } from '@/shared/api/generated/request-prd/request-prd';
import { UI } from '@/shared/config/ui';
import { ListSection, Section } from '@/shared/ui/panel';

/** 대화에서 정한 것을 요청에 붙여 보여 줘요. 에이전트가 답을 마칠 때마다 서버가 다시 적은 것을 받아요. */
export function RequestPrd({ requestId, open }: { requestId: string; open: boolean }) {
  const { data: chat } = useChat(requestId);
  const { data, refetch } = usePrd(requestId);
  const rewrite = usePostPrd({ mutation: { onSuccess: () => refetch() } });
  useEffect(() => {
    if (chat?.state === 'ready') void refetch();
  }, [chat?.state, refetch]);
  if (!data || data.state === 'new') return null;
  const { state, problem, prd, left } = data;
  return (
    <details className="prd" open={open}>
      <summary>
        {UI.prd.title}
        <span className={`chip ${state === 'settled' ? 's-pass' : ''}`}>
          {state === 'open' ? UI.prd.leftCount(left.length) : UI.prd.states[state]}
        </span>
      </summary>
      {problem && (
        <div className="prd-problem">
          <p role="alert">{problem}</p>
          <button
            className="fm-button"
            disabled={rewrite.isPending}
            onClick={() => rewrite.mutate({ id: requestId })}
          >
            {UI.prd.retry}
          </button>
        </div>
      )}
      <ListSection title={UI.prd.left} items={left.map(item)} />
      {prd && <Written prd={prd} />}
    </details>
  );
}

const item = (text: string) => <li key={text}>{text}</li>;

function Written({ prd }: { prd: Prd }) {
  const { line, product, can, hypothesis, rules, screens, excluded, events, decided } = prd;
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
      <ListSection
        title={UI.prd.decided}
        items={decided.map(({ question, answer }) => (
          <li key={question}>
            <div className="panel-grow">
              <p className="panel-muted">{question}</p>
              {answer}
            </div>
          </li>
        ))}
      />
    </>
  );
}
