import { Pencil } from 'lucide-react';
import { usePrd } from '@/entities/request-prd';
import { UI } from '@/shared/config/ui';

/** PRD를 고치는 양식을 열어요. 적은 PRD가 있어야 나와요. */
export function EditPrd({ requestId, onOpen }: { requestId: string; onOpen: () => void }) {
  const { data } = usePrd(requestId);
  if (!data?.prd) return null;
  return (
    <button className="fm-button" disabled={Boolean(data.locked)} title={data.locked} onClick={onOpen}>
      <Pencil size={14} />
      {UI.edit}
    </button>
  );
}
