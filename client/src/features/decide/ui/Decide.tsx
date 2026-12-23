import { useQueryClient } from '@tanstack/react-query';
import { Check, Undo2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode, SubmitEvent } from 'react';
import type { Task } from '@/entities/task';
import { getGetTasksQueryKey, usePostVote } from '@/shared/api/generated/task/task';
import { getGetChatQueryKey } from '@/shared/api/generated/request-chat/request-chat';
import { UI } from '@/shared/config/ui';

/** 받아들이거나, 고칠 것을 적어 에이전트에게 돌려보내요. children은 버튼 옆에 이어 놓아요. */
export function Decide({ task: { id, requestId, blocked }, children }: { task: Task; children: ReactNode }) {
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
  const giveBack = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const note = new FormData(event.currentTarget).get('note') as string;
    mutate({ id, data: { approve: false, note } });
  };
  const disabled = Boolean(blocked) || isPending;
  return (
    <div className="decide">
      {blocked && <p className="fm-muted">{blocked}</p>}
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <div className="decide-buttons">
        <button
          className="fm-button fm-primary"
          disabled={disabled}
          onClick={() => mutate({ id, data: { approve: true } })}
        >
          <Check size={14} />
          {UI.queue.approve}
        </button>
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
        <form onSubmit={giveBack}>
          <textarea
            name="note"
            required
            autoFocus
            rows={3}
            aria-label={UI.queue.note}
            placeholder={UI.queue.notePlaceholder}
          />
          <button className="fm-button" disabled={disabled}>
            {UI.queue.send}
          </button>
        </form>
      )}
    </div>
  );
}
