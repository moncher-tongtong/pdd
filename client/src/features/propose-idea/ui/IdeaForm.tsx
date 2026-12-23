import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode, SubmitEvent } from 'react';
import { getGetIdeasQueryKey, usePostIdea } from '@/shared/api/generated/idea/idea';
import type { Place } from '@/entities/idea';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';

const { fields, examples, hints } = UI.idea;

/** 적은 그대로 서버에 보내요. 목록에 나오면 양식을 비우고 `onDone`을 불러요. 맵에서 고른 자리에 적을 때는 그 자리를 함께 보내요. */
export function IdeaForm({ place, onDone }: { place?: Place; onDone: () => void }) {
  const client = useQueryClient();
  const { mutate, isPending, error } = usePostIdea({
    mutation: { onSuccess: () => client.invalidateQueries({ queryKey: getGetIdeasQueryKey() }) },
  });
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const value = (name: keyof typeof fields): string => values.get(name) as string;
    mutate(
      {
        data: { label: value('label'), body: value('body'), figma: value('figma'), place },
      },
      {
        onSuccess: () => {
          form.reset();
          onDone();
        },
      },
    );
  };
  return (
    <form className="idea-form" aria-label={UI.idea.title} onSubmit={submit}>
      <Field name="label">
        <input name="label" required placeholder={examples.label} />
      </Field>
      <Field name="body" hint={hints.body}>
        <textarea name="body" required rows={6} placeholder={examples.body} />
      </Field>
      <Field name="figma" optional hint={hints.figma}>
        <input name="figma" placeholder={examples.figma} />
      </Field>
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <ActionButton primary busy={isPending} disabled={isPending}>
        {UI.idea.submit}
      </ActionButton>
    </form>
  );
}

function Field(props: { name: keyof typeof fields; optional?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label>
      <span>
        {fields[props.name]} {props.optional && <small>{UI.idea.optional}</small>}
      </span>
      {props.children}
      {props.hint && <small>{props.hint}</small>}
    </label>
  );
}
