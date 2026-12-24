import { FileDiff, GitMerge, Hammer, ListTree } from 'lucide-react';
import { useState } from 'react';
import { useBuild } from '@/entities/request-build';
import {
  useDeleteBuild,
  usePostBuild,
  usePostBuildMerge,
} from '@/shared/api/generated/request-build/request-build';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import type { BuildAddress } from '@/shared/lib/route';
import { ActionButton } from '@/shared/ui/ActionButton';
import { PanelLink } from '@/shared/ui/PanelLink';
import { MergeDialog } from './MergeDialog';

/**
 * 만들고 합치는 버튼과, 과정과 바뀐 파일을 여는 버튼이에요.
 *
 * 만들거나 합치는 동안 그 버튼은 자리를 지키면서 돌고, 다시 누르면 취소해요. 맵에 반영하는 것까지 끝나야 사라져요.
 */
export function BuildButtons({ requestId, open }: { requestId: string; open?: BuildAddress['view'] }) {
  const { data, refetch } = useBuild(requestId);
  const [asking, setAsking] = useState(false);
  const mutation = { onSettled: () => refetch() };
  const build = usePostBuild({ mutation });
  const merge = usePostBuildMerge({ mutation });
  const cancel = useDeleteBuild({ mutation });
  if (!data || data.state === 'none') return null;
  const { state, doing, cancelable, cancelingMerge, locked, toSee = [] } = data;
  const sending = build.isPending || merge.isPending || cancel.isPending;
  const disabled = sending || !!locked;
  const error = build.error ?? merge.error ?? cancel.error;
  return (
    <>
      {doing && (
        <ActionButton
          busy
          disabled={!cancelable || disabled}
          title={locked}
          onClick={() => cancel.mutate({ id: requestId })}
        >
          {state === 'canceling'
            ? UI.build.states.canceling
            : state === 'merging'
              ? UI.build.cancelMerge
              : UI.build.cancel}
        </ActionButton>
      )}
      {(state === 'ready' || state === 'stopped') && (
        <ActionButton
          icon={Hammer}
          busy={sending}
          disabled={disabled}
          title={locked}
          onClick={() => build.mutate({ id: requestId })}
        >
          {state === 'ready' ? UI.build.start : UI.build.retry}
        </ActionButton>
      )}
      {state === 'built' && (
        <ActionButton
          icon={GitMerge}
          busy={sending}
          disabled={disabled}
          title={locked}
          onClick={() => setAsking(true)}
        >
          {UI.build.merge}
        </ActionButton>
      )}
      {asking && (
        <MergeDialog
          toSee={toSee}
          onConfirm={() => merge.mutate({ id: requestId })}
          onClose={() => setAsking(false)}
        />
      )}
      {(state === 'built' || state === 'merging' || cancelingMerge || state === 'merged') && (
        <PanelLink
          icon={FileDiff}
          label={UI.build.seeChanges}
          to={ROUTES.changes(requestId)}
          back={ROUTES.requests}
          open={open === 'changes'}
        />
      )}
      {state !== 'ready' && (
        <PanelLink
          icon={ListTree}
          label={UI.build.seeSteps}
          to={ROUTES.build(requestId)}
          back={ROUTES.requests}
          open={open === 'build'}
        />
      )}
      {error instanceof Error && <p role="alert">{error.message}</p>}
    </>
  );
}
