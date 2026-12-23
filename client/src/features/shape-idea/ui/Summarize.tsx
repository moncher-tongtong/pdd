import type { Idea } from '@/entities/idea';
import { postSummary } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { Working } from '@/shared/ui/Working';
import { useIdeaChange } from '../model/useIdeaChange';

/** 아이디어를 올리면 서버가 알아서 정리해요. 마치지 못했을 때만 다시 시켜요. */
export function Summarize({ idea: { id, summaryState, summarizingSince, problem } }: { idea: Idea }) {
  const { mutate, isPending, error } = useIdeaChange();
  if (summarizingSince) return <Working since={summarizingSince}>{UI.idea.summarizing}</Working>;
  if (summaryState === 'ready') return null;
  return (
    <div className="idea-form">
      <p role="alert">{error?.message ?? problem ?? UI.idea.stale}</p>
      <ActionButton busy={isPending} disabled={isPending} onClick={() => mutate(() => postSummary(id))}>
        {UI.idea.summarize}
      </ActionButton>
    </div>
  );
}
