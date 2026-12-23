import { useQueryClient } from '@tanstack/react-query';
import type { SubmitEvent } from 'react';
import type { Place } from '@/entities/map';
import { getGetRequestsQueryKey } from '@/shared/api/generated/feature-request/feature-request';
import {
  getGetDirectWorksQueryKey,
  usePostDirectWork,
} from '@/shared/api/generated/request-intake/request-intake';
import { UI } from '@/shared/config/ui';
import { ROUTES } from '@/shared/lib/route';
import { ActionButton } from '@/shared/ui/ActionButton';
import { BriefFields, briefIn } from '@/shared/ui/BriefFields';

/** 아이디어 없이 작업을 시작하고, 이어서 이야기할 수 있게 대화를 열어요. 맵에서 고른 자리에 적을 때는 그 자리를 함께 보내요. */
export function WorkForm({ place }: { place?: Place }) {
  const client = useQueryClient();
  const { mutate, isPending, error } = usePostDirectWork({
    mutation: {
      onSuccess: () =>
        Promise.all(
          [getGetRequestsQueryKey(), getGetDirectWorksQueryKey()].map((queryKey) =>
            client.invalidateQueries({ queryKey }),
          ),
        ),
    },
  });
  const submit = (event: SubmitEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = event.currentTarget;
    mutate(
      { data: { ...briefIn(form), place } },
      {
        onSuccess: ({ id }) => {
          form.reset();
          window.location.hash = ROUTES.chat(ROUTES.requests, id);
        },
      },
    );
  };
  return (
    <form className="idea-form" aria-label={UI.request.start} onSubmit={submit}>
      <BriefFields words={UI.request} />
      {error instanceof Error && <p role="alert">{error.message}</p>}
      <ActionButton primary busy={isPending} disabled={isPending}>
        {UI.request.submit}
      </ActionButton>
    </form>
  );
}
