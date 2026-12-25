import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode, SubmitEvent } from 'react';

const ACTIONS = { suspend: '이용 정지', restore: '정지 해제', delete: '지우기' };

type Change = keyof typeof ACTIONS;

/** 바꾸기 전에 묻는 것이에요. */
export interface Question {
  title: string;
  /** 바꾸면 어떻게 되는지예요. */
  effect: string;
  /** 보내는 버튼에 적을 말이에요. */
  action: string;
  /** 까닭보다 먼저 적을 칸이에요. */
  fields?: ReactNode;
  /** `fields`에 적은 것은 그 칸을 놓은 쪽이 꺼내요. */
  send: (reason: string, fields: FormData) => Promise<unknown>;
}

/** 조직이나 사람을 멈추고 되살리고 지우는 버튼이에요. 지우기는 멈춘 것에만 있어요. */
export function Changes({
  name,
  isSuspended,
  questions,
}: {
  name: string;
  isSuspended: boolean;
  questions: Record<Change, Omit<Question, 'action'>>;
}) {
  const [asking, setAsking] = useState<Change>();
  const toggle = isSuspended ? 'restore' : 'suspend';
  return (
    <>
      <button aria-label={`${name} ${ACTIONS[toggle]}`} onClick={() => setAsking(toggle)}>
        {ACTIONS[toggle]}
      </button>
      {isSuspended && (
        <button
          className="danger"
          aria-label={`${name} ${ACTIONS.delete}`}
          onClick={() => setAsking('delete')}
        >
          {ACTIONS.delete}
        </button>
      )}
      {asking && (
        <ChangeDialog
          {...questions[asking]}
          action={ACTIONS[asking]}
          isDanger={asking === 'delete'}
          onClose={() => setAsking(undefined)}
        />
      )}
    </>
  );
}

/** 지울 것의 이름을 그대로 적게 해요. */
export function Retype({ label, name }: { label: string; name: string }) {
  return (
    <label>
      <span>
        {label} <b className="exact">{name}</b> 그대로 입력하기
      </span>
      {/* 한 줄 칸은 붙여 넣은 이름에서 줄바꿈을 지워요. */}
      <textarea name="retyped" rows={1} required autoComplete="off" autoCapitalize="off" spellCheck={false} />
    </label>
  );
}

/** `Retype`에 적은 글이에요. */
export const retyped = (fields: FormData): string => fields.get('retyped') as string;

/** 까닭을 물어요. 서버가 받으면 닫고, 거절하면 적은 것을 두고 서버가 한 말을 보여 줘요. */
export function ChangeDialog({
  title,
  effect,
  action,
  fields,
  send,
  isDanger,
  onClose,
}: Question & { isDanger?: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { mutate, isPending, error } = useMutation({
    mutationFn: (fields: FormData) => send(fields.get('reason') as string, fields),
  });
  useEffect(() => dialog.current!.showModal(), []);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    mutate(new FormData(event.currentTarget), { onSuccess: () => dialog.current!.close() });
  };
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      // 답이 오기 전에 닫으면 바뀌었는지 거절당했는지 모르게 돼요. Chrome은 `cancel`을 막아도 Escape를 두 번 누르면 닫고, Safari는 `closedby`를 몰라요.
      closedby={isPending ? 'none' : undefined}
      onCancel={(event) => isPending && event.preventDefault()}
      onClose={onClose}
    >
      <form onSubmit={submit}>
        <h2 id={titleId}>{title}</h2>
        <p>{effect}</p>
        {fields}
        <label>
          이유 (운영자만 볼 수 있어요)
          <input name="reason" required autoComplete="off" />
        </label>
        {error && <p role="alert">{error.message}</p>}
        <div className="buttons">
          <button type="button" disabled={isPending} onClick={() => dialog.current!.close()}>
            취소
          </button>
          <button className={isDanger ? 'primary danger' : 'primary'} disabled={isPending}>
            {action}
          </button>
        </div>
      </form>
    </dialog>
  );
}
