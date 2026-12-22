import { lookup, nodeToken } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { useSelection } from '@/features/select-on-map';

/** 누르면 맵에서 그 기능이나 바깥을 골라요. */
export function Jump({ id, view }: { id: string; view: MapView }) {
  const { pick } = useSelection(view);
  const { features, outside } = lookup(view);
  return (
    <button type="button" className="panel-jump" onClick={() => pick(nodeToken(id))}>
      {(features.get(id) ?? outside.get(id))!.label}
    </button>
  );
}
