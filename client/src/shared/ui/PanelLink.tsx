import type { LucideIcon } from 'lucide-react';

/** 옆에 창을 여는 버튼이에요. 열려 있을 때 다시 누르면 창을 닫고 `back`으로 돌아가요. */
export function PanelLink({
  icon: Icon,
  label,
  to,
  back,
  open,
}: {
  icon: LucideIcon;
  label: string;
  to: string;
  back: string;
  open: boolean;
}) {
  return (
    <a className="fm-button" href={open ? back : to} aria-current={open || undefined}>
      <Icon size={14} />
      {label}
    </a>
  );
}
