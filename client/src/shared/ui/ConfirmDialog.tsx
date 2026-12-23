import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { UI } from '@/shared/config/ui';

/** 되돌리기 어려운 일을 하기 전에 한 번 더 물어요. Esc를 누르거나 취소하면 아무 일도 하지 않아요. */
export function ConfirmDialog({
  title,
  action,
  children,
  onConfirm,
  onClose,
}: {
  title: string;
  action: string;
  children: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current!.showModal(), []);
  return (
    <dialog ref={dialog} className="confirm" aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      {children}
      <div className="confirm-buttons">
        <button className="fm-button" onClick={onClose}>
          {UI.cancel}
        </button>
        <button
          className="fm-button fm-primary"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {action}
        </button>
      </div>
    </dialog>
  );
}
