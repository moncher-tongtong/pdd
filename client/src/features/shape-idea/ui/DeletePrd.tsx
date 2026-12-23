import { useQueryClient } from '@tanstack/react-query';
import { useIdeas } from '@/entities/idea';
import { getGetRequestsQueryKey } from '@/shared/api/generated/feature-request/feature-request';
import { deleteConfirmation } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { DeleteButton } from '@/shared/ui/DeleteButton';
import { useIdeaChange } from '../model/useIdeaChange';

/** PRD를 지우고 컨펌하기 전의 아이디어로 돌아가요. */
export function DeletePrd({ requestId }: { requestId: string }) {
  const client = useQueryClient();
  const { data: ideas } = useIdeas();
  const { mutate, isPending, error } = useIdeaChange();
  const idea = ideas?.find(({ id }) => id === requestId);
  if (!idea) return null;
  const remove = (): void =>
    mutate(() => deleteConfirmation(requestId), {
      onSuccess: () => {
        window.location.hash = ROUTES.idea(requestId);
        return client.invalidateQueries({ queryKey: getGetRequestsQueryKey() });
      },
    });
  return (
    <>
      <DeleteButton
        label={UI.delete}
        warning={UI.request.deleteWarning}
        busy={isPending}
        kept={idea.kept}
        onDelete={remove}
      />
      {error && <p role="alert">{error.message}</p>}
    </>
  );
}
