import type { SubmitEvent } from 'react';
import type { MapView } from '@/entities/map';
import { usePostRequest } from '@/shared/api/generated/feature-request/feature-request';
import { UI } from '@/shared/config/ui';

const { fields, examples, hints } = UI.request;

/** 새 기능의 자리, 할 수 있게 된 일, 가설, 규칙을 적어 보내요. 보내고 나면 양식을 비워요. */
export function RequestForm({ view }: { view: MapView }) {
  const { mutate, isPending, isError } = usePostRequest();
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const value = (name: keyof typeof fields): string => (values.get(name) as string).trim();
    mutate(
      {
        data: {
          product: value('product'),
          label: value('label'),
          can: value('can'),
          hypothesis: value('hypothesis'),
          rules: value('rules')
            .split('\n')
            .map((rule) => rule.trim())
            .filter(Boolean),
          event: value('event') || undefined,
        },
      },
      { onSuccess: () => form.reset() },
    );
  };
  return (
    <form className="req-form" onSubmit={submit}>
      <h2>{UI.request.title}</h2>
      <label>
        {fields.product}
        <select name="product" required>
          {view.lines.map((line) => (
            <optgroup key={line.id} label={line.label}>
              {view.products
                .filter((product) => product.line === line.id)
                .map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        {fields.label}
        <input name="label" required pattern=".*\S.*" />
      </label>
      <label>
        {fields.can}
        <input name="can" required pattern=".*\S.*" placeholder={examples.can} />
      </label>
      <label>
        {fields.hypothesis}
        <input name="hypothesis" required pattern=".*\S.*" placeholder={examples.hypothesis} />
      </label>
      <label>
        {fields.rules}
        <textarea name="rules" required rows={4} />
        <small>{hints.rules}</small>
      </label>
      <label>
        {fields.event}
        <input name="event" />
        <small>{hints.event}</small>
      </label>
      {isError && <p role="alert">{UI.request.failed}</p>}
      <button className="req-primary" disabled={isPending}>
        {UI.request.submit}
      </button>
    </form>
  );
}
