import { useQueryClient } from '@tanstack/react-query';
import type { FeatureRequest } from '@/entities/feature-request';
import { useBuild } from '@/entities/request-build';
import { getGetRequestsQueryKey } from '@/shared/api/generated/feature-request/feature-request';
import { getGetIdeasQueryKey } from '@/shared/api/generated/idea/idea';
import {
  getGetDirectWorksQueryKey,
  useDeleteRequest,
} from '@/shared/api/generated/request-intake/request-intake';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { DeleteButton } from '@/shared/ui/DeleteButton';

/** PRD를 지워요. 아이디어에서 나왔으면 컨펌하기 전의 아이디어로 돌아가요. */
export function DeletePrd({ request: { id, direct } }: { request: FeatureRequest }) {
  const client = useQueryClient();
  const { data: build } = useBuild(id);
  const { mutate, isPending, error } = useDeleteRequest({
    mutation: {
      onSuccess: () => {
        window.location.hash = direct ? ROUTES.requests : ROUTES.idea(id);
        return Promise.all(
          [getGetRequestsQueryKey(), getGetIdeasQueryKey(), getGetDirectWorksQueryKey()].map((queryKey) =>
            client.invalidateQueries({ queryKey }),
          ),
        );
      },
    },
  });
  if (!build) return null;
  return (
    <>
      <DeleteButton
        label={UI.delete}
        warning={direct ? UI.request.deleteWarning : `${UI.request.deleteWarning} ${UI.request.ideaStays}`}
        busy={isPending}
        kept={build.kept}
        onDelete={() => mutate({ id })}
      />
      {error instanceof Error && <p role="alert">{error.message}</p>}
    </>
  );
}
