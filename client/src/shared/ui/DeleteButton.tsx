import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ActionButton } from './ActionButton';
import { ConfirmDialog } from './ConfirmDialog';

/** 지우면 되살릴 수 없어서 무엇이 사라지는지 알리고 한 번 더 물어요. */
export function DeleteButton({
  label,
  warning,
  busy,
  kept,
  onDelete,
}: {
  label: string;
  /** 무엇이 사라지고 무엇이 남는지예요. */
  warning: string;
  busy: boolean;
  /** 지금 지울 수 없는 까닭이에요. */
  kept?: string;
  onDelete: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <ActionButton
        type="button"
        icon={Trash2}
        busy={busy}
        disabled={busy || Boolean(kept)}
        title={kept}
        onClick={() => setAsking(true)}
      >
        {label}
      </ActionButton>
      {asking && (
        <ConfirmDialog
          title={`${label}할까요?`}
          action={label}
          onConfirm={onDelete}
          onClose={() => setAsking(false)}
        >
          <p>{warning}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
