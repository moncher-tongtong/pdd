import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Idea } from '@/entities/idea';
import { getGetIdeasQueryKey } from '@/shared/api/generated/idea/idea';

/** 무엇을 바꾸든 서버가 바뀐 아이디어를 돌려줘서 목록의 그 자리에 갈아 끼워요. */
export function useIdeaChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: () => Promise<Idea>) => change(),
    onSuccess: (idea) =>
      client.setQueryData<Idea[]>(getGetIdeasQueryKey(), (ideas) =>
        ideas?.map((item) => (item.id === idea.id ? idea : item)),
      ),
  });
}
