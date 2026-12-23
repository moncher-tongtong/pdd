import type { Idea } from '@/entities/idea';
import { deleteOpinion, putOpinion } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { useIdeaChange } from '../model/useIdeaChange';

/** 적은 그대로 보여 주고, 컨펌하기 전에는 올린 사람이 PRD로 넘기지 않을 것을 빼요. */
export function Opinion({
  idea: { id: idea, mine, confirmedBy },
  opinion: { id, author, text, createdAt, dropped },
}: {
  idea: Idea;
  opinion: Idea['opinions'][number];
}) {
  const { mutate, isPending, error } = useIdeaChange();
  return (
    <li className={dropped ? 'opinion-dropped' : undefined}>
      <strong>{author}</strong>
      {dropped && <span className="chip">{UI.idea.dropped}</span>}
      <time className="panel-side">{new Date(createdAt * 1000).toLocaleString('ko-KR')}</time>
      <p className="idea-opinion">{text}</p>
      {error && <p role="alert">{error.message}</p>}
      {mine && !confirmedBy && (
        <ActionButton
          busy={isPending}
          disabled={isPending}
          onClick={() => mutate(() => (dropped ? putOpinion(idea, id) : deleteOpinion(idea, id)))}
        >
          {dropped ? UI.idea.restore : UI.idea.drop}
        </ActionButton>
      )}
    </li>
  );
}
