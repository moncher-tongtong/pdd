import { usePrd } from '@/entities/request-prd';
import { UI } from '@/shared/config/ui';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

/** 앱의 `main`이 바뀌는 일이라 한 번 더 묻고, 사람이 봐야 하는 규칙을 다시 보여 줘요. */
export function MergeDialog(props: { requestId: string; onConfirm: () => void; onClose: () => void }) {
  const { data } = usePrd(props.requestId);
  const looks = data?.prd?.rules.filter(({ check }) => check === 'screen') ?? [];
  return (
    <ConfirmDialog
      title={UI.build.confirm.title}
      action={UI.build.confirm.action}
      onConfirm={props.onConfirm}
      onClose={props.onClose}
    >
      <p>{UI.build.confirm.body}</p>
      {looks.length > 0 && (
        <>
          <p>{UI.build.confirm.looks}</p>
          <ul>
            {looks.map(({ id, text }) => (
              <li key={id}>{text}</li>
            ))}
          </ul>
        </>
      )}
    </ConfirmDialog>
  );
}
