import type { KeyboardEvent } from 'react';

/** SVG 안의 것을 버튼처럼 누를 수 있게 하는 속성이에요. 올리면 미리 비추고 누르거나 Enter, 스페이스를 치면 골라요. */
export function pressable(onLight: (on: boolean) => void, onPick: () => void) {
  return {
    tabIndex: 0,
    role: 'button',
    onMouseEnter: () => onLight(true),
    onMouseLeave: () => onLight(false),
    onClick: onPick,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onPick();
    },
  };
}
