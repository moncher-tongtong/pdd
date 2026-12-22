import { create } from 'zustand';
import type { Level } from '@/entities/map';

interface Selection {
  /** 고른 깊이예요. 고르기 전에는 맵이 처음 펼칠 깊이를 정해요. */
  depth: Level | null;
  /** 맵에서 고른 것과 올려 둔 것이에요. */
  picked: string | null;
  hovered: string | null;
  /** 고른 기능 안에서 고른 구성요소와 올려 둔 구성요소예요. */
  part: string | null;
  hoveredPart: string | null;
  allLinks: boolean;
}

/** 맵에서 무엇을 보고 있는지예요. 서버에서 받은 맵은 여기에 두지 않고 이름만 들고 있어요. */
export const useSelectionStore = create<Selection>(() => ({
  depth: null,
  picked: null,
  hovered: null,
  part: null,
  hoveredPart: null,
  allLinks: false,
}));
