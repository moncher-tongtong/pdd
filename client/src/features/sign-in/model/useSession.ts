import { useQueryClient } from '@tanstack/react-query';
import { useDeleteSession, usePostSession } from '@/shared/api/generated/account/account';

/** 누가 쓰는지 바뀌면 앞사람이 받아 둔 것과 거절당한 것을 비우고 새로 받아요. */
function useStartOver() {
  const client = useQueryClient();
  return { mutation: { onSuccess: () => client.resetQueries() } };
}

export const useSignIn = () => usePostSession(useStartOver());

export const useSignOut = () => useDeleteSession(useStartOver());
