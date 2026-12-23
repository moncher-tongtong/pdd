import { useQueryClient } from '@tanstack/react-query';
import { Check, UserMinus, UserPlus } from 'lucide-react';
import type { SubmitEvent } from 'react';
import type { Idea } from '@/entities/idea';
import { getGetRequestsQueryKey } from '@/shared/api/generated/feature-request/feature-request';
import { deleteParticipant, postConfirmation, putParticipant } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { useIdeaChange } from '../model/useIdeaChange';

/** 올린 사람은 컨펌하고, 다른 사람은 참여하거나 그만둬요. */
export function Confirm({ idea: { id, mine, joined, blocked } }: { idea: Idea }) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useIdeaChange();
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const deployNow = new FormData(event.currentTarget).has('deployNow');
    mutate(() => postConfirmation(id, { deployNow }), {
      onSuccess: () => client.invalidateQueries({ queryKey: getGetRequestsQueryKey() }),
    });
  };
  return (
    <form className="idea-form" aria-label={UI.idea.confirm} onSubmit={submit}>
      {mine && (
        <label className="req-check">
          <input name="deployNow" type="checkbox" />
          <span>{UI.request.deployNow}</span>
          <small>{UI.request.deployNowHint}</small>
        </label>
      )}
      {blocked && <p className="fm-muted">{blocked}</p>}
      {error && <p role="alert">{error.message}</p>}
      <div className="decide-buttons">
        {mine ? (
          <button className="fm-button fm-primary" disabled={Boolean(blocked) || isPending}>
            <Check size={14} />
            {UI.idea.confirm}
          </button>
        ) : (
          <button
            type="button"
            className="fm-button"
            disabled={isPending}
            onClick={() => mutate(() => (joined ? deleteParticipant(id) : putParticipant(id)))}
          >
            {joined ? <UserMinus size={14} /> : <UserPlus size={14} />}
            {joined ? UI.idea.leave : UI.idea.join}
          </button>
        )}
      </div>
    </form>
  );
}
