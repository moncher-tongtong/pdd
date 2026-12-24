import { useMutation } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';

const ACTIONS = { suspend: '멈추기', restore: '되살리기', delete: '지우기' };

type Change = keyof typeof ACTIONS;

/** 바꾸기 전에 묻는 것이에요. */
interface Question {
  title: string;
  /** 바꾸면 어떻게 되는지예요. */
  effect: string;
  /** 지울 것의 이름을 그대로 적게 해요. */
  retype?: { label: string; name: string };
  send: (answer: { reason: string; retyped: string }) => Promise<unknown>;
}

/** 조직이나 사람을 멈추고 되살리고 지우는 버튼이에요. 지우기는 멈춘 것에만 있어요. */
export function Changes({
  name,
  isSuspended,
  questions,
}: {
  name: string;
  isSuspended: boolean;
  questions: Record<Change, Question>;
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
        <ChangeDialog change={asking} question={questions[asking]} onClose={() => setAsking(undefined)} />
      )}
    </>
  );
}

/** 까닭을 물어요. 서버가 받으면 닫고, 거절하면 적은 것을 두고 서버가 한 말을 보여 줘요. */
function ChangeDialog({
  change,
  question: { title, effect, retype, send },
  onClose,
}: {
  change: Change;
  question: Question;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const { mutate, isPending, error } = useMutation({ mutationFn: send });
  useEffect(() => dialog.current!.showModal(), []);
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutate(
      { reason: form.get('reason') as string, retyped: form.get('retyped') as string },
      { onSuccess: () => dialog.current!.close() },
    );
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
        {retype && (
          <label>
            <span>
              {retype.label} <b className="exact">{retype.name}</b> 그대로 적기
            </span>
            {/* 한 줄 칸은 붙여 넣은 이름에서 줄바꿈을 지워요. */}
            <textarea
              name="retyped"
              rows={1}
              required
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </label>
        )}
        <label>
          까닭 (운영자끼리만 봐요)
          <input name="reason" required autoComplete="off" />
        </label>
        {error && <p role="alert">{error.message}</p>}
        <div className="buttons">
          <button type="button" disabled={isPending} onClick={() => dialog.current!.close()}>
            취소
          </button>
          <button className={change === 'delete' ? 'primary danger' : 'primary'} disabled={isPending}>
            {ACTIONS[change]}
          </button>
        </div>
      </form>
    </dialog>
  );
}
