import { useQueryClient } from '@tanstack/react-query';
import { getGetIdeasQueryKey, useDeleteIdea } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { DeleteButton } from '@/shared/ui/DeleteButton';

export function DeleteIdea({ id }: { id: string }) {
  const client = useQueryClient();
  const { mutate, isPending, error } = useDeleteIdea({
    mutation: {
      onSuccess: () => {
        window.location.hash = ROUTES.ideas;
        return client.invalidateQueries({ queryKey: getGetIdeasQueryKey() });
      },
    },
  });
  return (
    <>
      <DeleteButton
        label={UI.delete}
        warning={UI.idea.deleteWarning}
        busy={isPending}
        onDelete={() => mutate({ id })}
      />
      {error instanceof Error && <p role="alert">{error.message}</p>}
    </>
  );
}
