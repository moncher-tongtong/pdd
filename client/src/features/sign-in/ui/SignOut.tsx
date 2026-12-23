import { LogOut } from 'lucide-react';
import { useGetSession } from '@/shared/api/generated/account/account';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { useSignOut } from '../model/useSession';

export function SignOut() {
  const { data: session } = useGetSession();
  const { mutate, isPending } = useSignOut();
  if (session?.state !== 'signed-in') return null;
  return (
    <p className="sign-out">
      <span className="fm-muted">{session.email}</span>
      <ActionButton
        type="button"
        icon={LogOut}
        busy={isPending}
        disabled={isPending}
        onClick={() => mutate()}
      >
        {UI.signIn.signOut}
      </ActionButton>
    </p>
  );
}
