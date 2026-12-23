import { useQueryClient } from '@tanstack/react-query';
import { Check, Undo2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode, SubmitEvent } from 'react';
import type { Task } from '@/entities/task';
import { getGetTasksQueryKey, usePostVote } from '@/shared/api/generated/task/task';
import { getGetChatQueryKey } from '@/shared/api/generated/request-chat/request-chat';
import { UI } from '@/shared/config/ui';

/** 받아들이거나 답을 정해요. 까닭을 적어 에이전트에게 돌려보낼 수도 있어요. children은 버튼 옆에 이어 놓아요. */
export function Decide({ task, children }: { task: Task; children: ReactNode }) {
  const { id, kind, requestId, ask, blocked, votes } = task;
  const client = useQueryClient();
  const [returning, setReturning] = useState(false);
  const { mutate, isPending, error } = usePostVote({
    mutation: {
      onSettled: () =>
        Promise.all(
          [getGetTasksQueryKey(), getGetChatQueryKey(requestId)].map((queryKey) =>
            client.invalidateQueries({ queryKey }),
          ),
        ),
    },
  });
  const send = (event: SubmitEvent<HTMLFormElement>, approve: boolean): void => {
    event.preventDefault();
    const note = new FormData(event.currentTarget).get('note') as string;
    mutate({ id, data: { approve, note } });
  };
  const answerForm = `answer-${id}`;
  const proposed = votes.at(-1)?.note ?? ask?.suggestion;
  const returns = UI.queue.returns[kind];
  const disabled = Boolean(blocked) || isPending;
  return (
    <div className="decide">
      {blocked && <p className="fm-muted">{blocked}</p>}
      {error instanceof Error && <p role="alert">{error.message}</p>}
      {ask && (
        <form id={answerForm} onSubmit={(event) => send(event, true)}>
          <label>
            {UI.queue.answer}
            <textarea key={proposed} name="note" required rows={2} defaultValue={proposed} />
          </label>
        </form>
      )}
      <div className="decide-buttons">
        {ask ? (
          <button className="fm-button fm-primary" form={answerForm} disabled={disabled}>
            <Check size={14} />
            {UI.queue.decide}
          </button>
        ) : (
          <button
            className="fm-button fm-primary"
            disabled={disabled}
            onClick={() => mutate({ id, data: { approve: true } })}
          >
            <Check size={14} />
            {UI.queue.approve}
          </button>
        )}
        <button
          className="fm-button"
          disabled={disabled}
          aria-expanded={returning}
          onClick={() => setReturning(!returning)}
        >
          <Undo2 size={14} />
          {UI.queue.giveBack}
        </button>
        {children}
      </div>
      {returning && (
        <form onSubmit={(event) => send(event, false)}>
          <textarea
            name="note"
            required
            autoFocus
            rows={3}
            aria-label={returns.note}
            placeholder={returns.placeholder}
          />
          <button className="fm-button" disabled={disabled}>
            {returns.send}
          </button>
        </form>
      )}
    </div>
  );
}
