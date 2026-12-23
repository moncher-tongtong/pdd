import { useQueryClient } from '@tanstack/react-query';
import { Check, UserMinus, UserPlus } from 'lucide-react';
import type { Idea } from '@/entities/idea';
import { getGetRequestsQueryKey } from '@/shared/api/generated/feature-request/feature-request';
import { deleteParticipant, postConfirmation, putParticipant } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { useIdeaChange } from '../model/useIdeaChange';

/** 올린 사람은 컨펌하고, 다른 사람은 참여하거나 그만둬요. */
export function Confirm({ idea: { id, mine, joined, blocked } }: { idea: Idea }) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useIdeaChange();
  const confirm = (): void =>
    mutate(() => postConfirmation(id), {
      onSuccess: () => client.invalidateQueries({ queryKey: getGetRequestsQueryKey() }),
    });
  return (
    <div className="idea-form">
      {blocked && <p className="fm-muted">{blocked}</p>}
      {error && <p role="alert">{error.message}</p>}
      <div className="decide-buttons">
        {mine ? (
          <ActionButton
            primary
            icon={Check}
            busy={isPending}
            disabled={Boolean(blocked) || isPending}
            onClick={confirm}
          >
            {UI.idea.confirm}
          </ActionButton>
        ) : (
          <ActionButton
            icon={joined ? UserMinus : UserPlus}
            busy={isPending}
            disabled={isPending}
            onClick={() => mutate(() => (joined ? deleteParticipant(id) : putParticipant(id)))}
          >
            {joined ? UI.idea.leave : UI.idea.join}
          </ActionButton>
        )}
      </div>
    </div>
  );
}
