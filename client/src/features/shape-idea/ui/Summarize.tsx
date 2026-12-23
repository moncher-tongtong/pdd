import type { Idea } from '@/entities/idea';
import { postSummary } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { useIdeaChange } from '../model/useIdeaChange';

/** 아이디어를 올리면 서버가 알아서 정리해요. 마치지 못했을 때만 다시 시켜요. */
export function Summarize({ idea: { id, summaryState, problem } }: { idea: Idea }) {
  const { mutate, isPending, error } = useIdeaChange();
  if (summaryState === 'writing') {
    return (
      <p role="status" className="fm-muted">
        {UI.idea.summarizing}
      </p>
    );
  }
  if (summaryState === 'ready') return null;
  return (
    <div className="idea-form">
      <p role="alert">{error?.message ?? problem ?? UI.idea.stale}</p>
      <button className="fm-button" disabled={isPending} onClick={() => mutate(() => postSummary(id))}>
        {UI.idea.summarize}
      </button>
    </div>
  );
}
