import type { ReactNode } from 'react';
import { UI } from '../config/ui';

/** 처음에 짧게 적는 말이에요. */
interface Brief {
  label: string;
  body: string;
  figma?: string;
}

type Words = Record<keyof Brief, string>;

/** 이름과 하고 싶은 것, Figma 주소를 적는 칸이에요. `brief`를 주면 채워 두고 고치게 해요. */
export function BriefFields({
  words: { fields, examples, hints },
  brief,
}: {
  words: { fields: Words; examples: Words; hints: Omit<Words, 'label'> };
  brief?: Brief;
}) {
  return (
    <>
      <Field label={fields.label}>
        <input name="label" required defaultValue={brief?.label} placeholder={examples.label} />
      </Field>
      <Field label={fields.body} hint={hints.body}>
        <textarea name="body" required rows={6} defaultValue={brief?.body} placeholder={examples.body} />
      </Field>
      <Field label={fields.figma} optional hint={hints.figma}>
        <input name="figma" defaultValue={brief?.figma} placeholder={examples.figma} />
      </Field>
    </>
  );
}

export function briefIn(form: HTMLFormElement): Required<Brief> {
  const values = new FormData(form);
  const value = (name: keyof Brief): string => values.get(name) as string;
  return { label: value('label'), body: value('body'), figma: value('figma') };
}

function Field(props: { label: string; optional?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label>
      <span>
        {props.label} {props.optional && <small>{UI.idea.optional}</small>}
      </span>
      {props.children}
      {props.hint && <small>{props.hint}</small>}
    </label>
  );
}
