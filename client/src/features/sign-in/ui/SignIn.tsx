import type { FormEvent } from 'react';
import { UI } from '@/shared/config/ui';
import { ActionButton } from '@/shared/ui/ActionButton';
import { useSignIn } from '../model/useSession';

/** 계정은 맥앱에서 만들고 여기서는 로그인만 해요. */
export function SignIn({ project }: { project: string }) {
  const { mutate, isPending, error } = useSignIn();
  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutate({ data: { email: form.get('email') as string, password: form.get('password') as string } });
  };
  return (
    <form className="sign-in" onSubmit={submit}>
      <h1>{UI.signIn.title(project)}</h1>
      <input
        name="email"
        type="email"
        autoComplete="username"
        aria-label={UI.signIn.email}
        placeholder={UI.signIn.email}
        required
      />
      <input
        name="password"
        type="password"
        autoComplete="current-password"
        aria-label={UI.signIn.password}
        placeholder={UI.signIn.password}
        required
      />
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <ActionButton primary busy={isPending} disabled={isPending}>
        {UI.signIn.submit}
      </ActionButton>
    </form>
  );
}
