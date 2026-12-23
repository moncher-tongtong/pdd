import { useQueryClient } from '@tanstack/react-query';
import type { SubmitEvent } from 'react';
import type { Idea } from '@/entities/idea';
import type { Place } from '@/entities/map';
import { getGetIdeasQueryKey, usePostIdea, usePutIdea } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { BriefFields, briefIn } from '@/shared/ui/BriefFields';

/** 적은 그대로 서버에 보내요. 목록에 나오면 양식을 비우고 `onDone`을 불러요. 맵에서 고른 자리에 적을 때는 그 자리를 함께 보내고, `idea`를 주면 그것을 고쳐요. */
export function IdeaForm({ idea, place, onDone }: { idea?: Idea; place?: Place; onDone: () => void }) {
  const client = useQueryClient();
  const mutation = { onSuccess: () => client.invalidateQueries({ queryKey: getGetIdeasQueryKey() }) };
  const post = usePostIdea({ mutation });
  const put = usePutIdea({ mutation });
  const { isPending, error } = idea ? put : post;
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const written = briefIn(form);
    const onSuccess = (): void => {
      form.reset();
      onDone();
    };
    if (idea) put.mutate({ id: idea.id, data: written }, { onSuccess });
    else post.mutate({ data: { ...written, place } }, { onSuccess });
  };
  return (
    <form className="idea-form" aria-label={idea ? UI.idea.editTitle : UI.idea.title} onSubmit={submit}>
      <BriefFields words={UI.idea} brief={idea} />
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <ActionButton primary busy={isPending} disabled={isPending}>
        {idea ? UI.save : UI.idea.submit}
      </ActionButton>
    </form>
  );
}
