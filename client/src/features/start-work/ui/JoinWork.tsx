import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserMinus, UserPlus } from 'lucide-react';
import { useDirectWorks } from '@/entities/feature-request';
import {
  deleteWorkParticipant,
  getGetDirectWorksQueryKey,
  putWorkParticipant,
} from '@/shared/api/generated/request-intake/request-intake';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';

/** 다른 사람이 바로 시작한 작업을 함께 확정하려고 참여하거나 그만둬요. 확정한 뒤에는 바꾸지 않아요. */
export function JoinWork({ requestId }: { requestId: string }) {
  const client = useQueryClient();
  const { data: works } = useDirectWorks();
  const work = works?.find(({ id }) => id === requestId);
  const { mutate, isPending, error } = useMutation({
    mutationFn: (joined: boolean) => (joined ? deleteWorkParticipant : putWorkParticipant)(requestId),
    onSettled: () => client.invalidateQueries({ queryKey: getGetDirectWorksQueryKey() }),
  });
  if (!work || work.mine || work.stage === 'settled') return null;
  return (
    <>
      <ActionButton
        icon={work.joined ? UserMinus : UserPlus}
        busy={isPending}
        disabled={isPending}
        onClick={() => mutate(work.joined)}
      >
        {work.joined ? UI.idea.leave : UI.idea.join}
      </ActionButton>
      {error && <p role="alert">{error.message}</p>}
    </>
  );
}
