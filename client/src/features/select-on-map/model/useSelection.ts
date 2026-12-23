import { Level, lookup, shows, targetOf } from '@/entities/map';
import type { MapView } from '@/entities/map';
import { useSelectionStore } from './store';

const { setState } = useSelectionStore;

/**
 * 고른 것을 지금 맵에 비춰 읽어요.
 *
 * 맵을 새로 받아도 보던 자리를 지켜요. 고른 것이 새 맵에서 사라졌으면 고르지 않은 것으로 봐요.
 */
export function useSelection(view: MapView) {
  const found = lookup(view);
  const state = useSelectionStore();
  const depth = state.depth ?? view.opened;
  const shape = view.shapes[depth];
  const picked = state.picked && shows(shape, state.picked) ? state.picked : null;
  const target = picked ? targetOf(picked, view) : undefined;
  const feature = target?.kind === 'feature' ? target.feature : undefined;
  const part = feature && state.part && found.parts.get(state.part)?.area === feature.id ? state.part : null;

  const pick = (token: string | null): void => {
    // 지금 깊이에 보이지 않는 것을 고르면 그것이 보이는 깊이까지 펼쳐요.
    const seen = !token || shows(shape, token);
    const next = seen
      ? depth
      : (Object.values(Level).find((level) => shows(view.shapes[level], token)) ?? depth);
    setState({ depth: next, picked: token, hovered: null, part: null, hoveredPart: null });
  };

  return {
    depth,
    shape,
    picked,
    /** 지금 비추는 것이에요. 올려 둔 것이 없으면 고른 것이에요. */
    lit: state.hovered ?? picked,
    /** 고른 것이 기능이면 그 기능이에요. */
    feature,
    part,
    litPart: state.hoveredPart ?? part,
    allLinks: state.allLinks,
    pick,
    toggle: (token: string): void => pick(token === picked ? null : token),
    light: (token: string | null): void => setState({ hovered: token }),
    changeDepth: (level: Level): void => setState({ depth: level, hovered: null }),
    togglePart: (id: string): void => setState({ part: id === part ? null : id }),
    lightPart: (id: string | null): void => setState({ hoveredPart: id }),
    showAllLinks: (on: boolean): void => setState({ allLinks: on }),
  };
}
