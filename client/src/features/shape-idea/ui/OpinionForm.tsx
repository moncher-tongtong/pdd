import type { SubmitEvent } from 'react';
import type { Idea } from '@/entities/idea';
import { postOpinion } from '@/shared/api/generated/idea/idea';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { useIdeaChange } from '../model/useIdeaChange';

export function OpinionForm({ idea: { id } }: { idea: Idea }) {
  const { mutate, isPending, error } = useIdeaChange();
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const text = new FormData(form).get('text') as string;
    mutate(() => postOpinion(id, { text }), { onSuccess: () => form.reset() });
  };
  return (
    <form className="idea-form" aria-label={UI.idea.addOpinion} onSubmit={submit}>
      <textarea
        name="text"
        required
        rows={3}
        aria-label={UI.idea.opinion}
        placeholder={UI.idea.opinionPlaceholder}
      />
      {error && <p role="alert">{error.message}</p>}
      <ActionButton busy={isPending} disabled={isPending}>
        {UI.idea.addOpinion}
      </ActionButton>
    </form>
  );
}
