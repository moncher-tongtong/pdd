import type { LucideIcon } from 'lucide-react';

/** 아이콘만 있는 버튼이에요. 이름은 올려 두면 보이고 화면 낭독기가 읽어요. 켜고 끄는 버튼이면 pressed를 줘요. */
export function IconButton({
  icon: Icon,
  label,
  pressed,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="fm-icon"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <Icon size={16} />
    </button>
  );
}
