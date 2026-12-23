import { useQueryClient } from '@tanstack/react-query';
import { getGetRequestsQueryKey } from '@/shared/api/generated/feature-request/feature-request';
import {
  getGetDeployQueryKey,
  useGetDeploy,
  usePutDeploy,
} from '@/shared/api/generated/request-deploy/request-deploy';
import { getGetTasksQueryKey } from '@/shared/api/generated/task/task';
import { UI } from '@/shared/config/ui';

/** PRD를 확정하기 전에 즉시 배포할지 골라요. 바꾸면 앞의 확정을 다시 받아요. */
export function ChooseDeploy({ requestId }: { requestId: string }) {
  const client = useQueryClient();
  const { data } = useGetDeploy(requestId);
  const { mutate, isPending, error } = usePutDeploy({
    mutation: {
      onSettled: () => {
        for (const queryKey of [
          getGetDeployQueryKey(requestId),
          getGetRequestsQueryKey(),
          getGetTasksQueryKey(),
        ])
          void client.invalidateQueries({ queryKey });
      },
    },
  });
  if (!data) return null;
  return (
    <label className="req-check">
      <input
        type="checkbox"
        checked={data.deployNow}
        disabled={Boolean(data.blocked) || isPending}
        onChange={({ target }) => mutate({ id: requestId, data: { deployNow: target.checked } })}
      />
      <span>{UI.request.deployNow}</span>
      <small>{data.blocked ?? UI.request.deployNowHint}</small>
      {error instanceof Error && <small role="alert">{error.message}</small>}
    </label>
  );
}
