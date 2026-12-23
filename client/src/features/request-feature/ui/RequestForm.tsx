import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode, SubmitEvent } from 'react';
import {
  getGetRequestsQueryKey,
  usePostRequest,
} from '@/shared/api/generated/feature-request/feature-request';
import { UI } from '@/shared/config/ui';

const { fields, examples, hints } = UI.request;

/** 적은 그대로 서버에 보내요. 서버가 받으면 양식을 비워요. */
export function RequestForm() {
  const client = useQueryClient();
  const { mutate, isPending, error } = usePostRequest();
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const value = (name: keyof typeof fields): string => values.get(name) as string;
    mutate(
      {
        data: {
          label: value('label'),
          idea: value('idea'),
          figma: value('figma'),
          deployNow: values.has('deployNow'),
        },
      },
      {
        onSuccess: () => {
          form.reset();
          void client.invalidateQueries({ queryKey: getGetRequestsQueryKey() });
        },
      },
    );
  };
  return (
    <form className="req-form" aria-label={UI.request.title} onSubmit={submit}>
      <h2>{UI.request.title}</h2>
      <Field name="label">
        <input name="label" required placeholder={examples.label} />
      </Field>
      <Field name="idea" hint={hints.idea}>
        <textarea name="idea" required rows={6} placeholder={examples.idea} />
      </Field>
      <Field name="figma" optional hint={hints.figma}>
        <input name="figma" placeholder={examples.figma} />
      </Field>
      <label className="req-check">
        <input name="deployNow" type="checkbox" />
        <span>{fields.deployNow}</span>
        <small>{hints.deployNow}</small>
      </label>
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <button className="fm-button fm-primary" disabled={isPending}>
        {UI.request.submit}
      </button>
    </form>
  );
}

function Field(props: { name: keyof typeof fields; optional?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label>
      <span>
        {fields[props.name]} {props.optional && <small>{UI.request.optional}</small>}
      </span>
      {props.children}
      {props.hint && <small>{props.hint}</small>}
    </label>
  );
}
