import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import type { Prd } from '@/entities/request-prd';
import type { RuleCheck } from '@/shared/api/generated/pdd.schemas';
import { getGetPrdQueryKey, usePutPrd } from '@/shared/api/generated/request-prd/request-prd';
import { getGetTasksQueryKey } from '@/shared/api/generated/task/task';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { Section } from '@/shared/ui/panel';
import { Rows } from './Rows';

const CHECKS = Object.entries(UI.prd.checks);

/** PRD를 대화 없이 바로 고쳐요. 고치는 동안 PRD가 바뀌어도 적던 것은 그대로 두고, 저장할 때 서버가 알려 줘요. */
export function PrdForm({
  requestId,
  onDone,
  ...now
}: {
  requestId: string;
  prd: Prd;
  version: number;
  onDone: () => void;
}) {
  const client = useQueryClient();
  const [{ prd, version }] = useState(now);
  const { mutate, isPending, error } = usePutPrd({
    mutation: {
      onSuccess: async (saved) => {
        client.setQueryData(getGetPrdQueryKey(requestId), saved);
        onDone();
        await client.invalidateQueries({ queryKey: getGetTasksQueryKey() });
      },
    },
  });
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const all = (name: string): string[] => form.getAll(name) as string[];
    const lines = (name: string): string[] => all(name)[0].split('\n');
    const [ids, checks, places, states, answers] = ['id', 'check', 'place', 'states', 'answer'].map(all);
    mutate({
      id: requestId,
      data: {
        version,
        can: all('can')[0],
        hypothesis: all('hypothesis')[0],
        rules: all('rule').map((text, i) => ({ id: ids[i], text, check: checks[i] as RuleCheck })),
        screens: all('screen').map((label, i) => ({
          label,
          place: places[i],
          states: states[i].split('\n'),
        })),
        excluded: lines('excluded'),
        events: lines('events'),
        uncounted: all('uncounted')[0],
        decided: all('question').map((question, i) => ({ question, answer: answers[i] })),
        open: lines('open'),
      },
    });
  };
  const text = (title: string, name: 'can' | 'hypothesis' | 'uncounted', hint?: string) => (
    <Section title={title}>
      <textarea name={name} aria-label={title} rows={2} placeholder={hint} defaultValue={prd[name]} />
    </Section>
  );
  const list = (title: string, name: 'excluded' | 'events' | 'open') => (
    <Section title={title}>
      <textarea
        name={name}
        aria-label={title}
        rows={3}
        placeholder={UI.prd.perLine}
        defaultValue={prd[name].join('\n')}
      />
    </Section>
  );
  return (
    <form aria-label={UI.prd.editTitle} onSubmit={submit}>
      {text(UI.prd.can, 'can')}
      {text(UI.hypothesis, 'hypothesis')}
      <Rows title={UI.rules} first={prd.rules}>
        {(rule) => (
          <>
            <input type="hidden" name="id" defaultValue={rule?.id} />
            <textarea name="rule" aria-label={UI.rules} required rows={2} defaultValue={rule?.text} />
            <select name="check" aria-label={UI.prd.check} defaultValue={rule?.check}>
              {CHECKS.map(([check, label]) => (
                <option key={check} value={check}>
                  {label}
                </option>
              ))}
            </select>
          </>
        )}
      </Rows>
      <Rows title={UI.sorts.screen} first={prd.screens}>
        {(screen) => (
          <>
            <input
              name="screen"
              aria-label={UI.prd.screen}
              placeholder={UI.prd.screen}
              required
              defaultValue={screen?.label}
            />
            <input
              name="place"
              aria-label={UI.prd.place}
              placeholder={UI.prd.place}
              required
              defaultValue={screen?.place}
            />
            <textarea
              name="states"
              aria-label={UI.prd.screenStates}
              rows={2}
              placeholder={UI.prd.screenStates}
              defaultValue={screen?.states.join('\n')}
            />
          </>
        )}
      </Rows>
      {list(UI.prd.excluded, 'excluded')}
      {list(UI.prd.events, 'events')}
      {text(UI.prd.uncounted, 'uncounted', UI.prd.uncountedHint)}
      <Rows title={UI.prd.decided} first={prd.decided}>
        {(decision) => (
          <>
            <input
              name="question"
              aria-label={UI.prd.question}
              placeholder={UI.prd.question}
              required
              defaultValue={decision?.question}
            />
            <textarea
              name="answer"
              aria-label={UI.prd.answer}
              rows={2}
              placeholder={UI.prd.answer}
              required
              defaultValue={decision?.answer}
            />
          </>
        )}
      </Rows>
      {list(UI.prd.left, 'open')}
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <div className="idea-buttons">
        <ActionButton primary busy={isPending} disabled={isPending}>
          {UI.save}
        </ActionButton>
        <button type="button" className="fm-button" onClick={onDone}>
          {UI.cancel}
        </button>
      </div>
    </form>
  );
}
