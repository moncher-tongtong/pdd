import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Team } from '@/entities/team';
import { getGetTeamQueryKey } from '@/shared/api/generated/team/team';

/** 무엇을 바꾸든 서버가 바뀐 팀 전체를 돌려줘서 그대로 갈아 끼워요. */
export function useTeamChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: () => Promise<Team>) => change(),
    onSuccess: (team) => client.setQueryData(getGetTeamQueryKey(), team),
  });
}
