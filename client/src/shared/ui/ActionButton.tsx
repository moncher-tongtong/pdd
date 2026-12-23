import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Spinner } from './Spinner';

/** 서버에 일을 시키는 버튼이에요. 그 일이 끝날 때까지 아이콘 자리가 돌아요. */
export function ActionButton({
  icon: Icon,
  busy,
  primary,
  children,
  ...rest
}: { icon?: LucideIcon; busy: boolean; primary?: boolean } & ComponentProps<'button'>) {
  return (
    <button className={primary ? 'fm-button fm-primary' : 'fm-button'} aria-busy={busy} {...rest}>
      {busy ? <Spinner /> : Icon && <Icon size={14} />}
      {children}
    </button>
  );
}
