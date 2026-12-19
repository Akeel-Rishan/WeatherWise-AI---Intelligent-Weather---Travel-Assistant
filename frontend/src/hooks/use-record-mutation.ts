'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { historyKeys } from '@/lib/query-keys';

export function useRecordMutation<Input, Result>(
  id: string,
  request: (input: Input) => Promise<Result>,
) {
  const client = useQueryClient();
  const key = historyKeys.mutation(id);
  const mutation = useMutation({
    mutationKey: key,
    mutationFn: request,
    retry: false,
    networkMode: 'always',
  });

  // Connecting a mutation to a record ID prevents simultaneous writes from different controls.
  async function run(
    input: Input,
    onSuccess: (result: Result) => void,
    onError?: (error: unknown) => void,
  ) {
    if (client.isMutating({ mutationKey: key }) > 0) return;
    try {
      onSuccess(await mutation.mutateAsync(input));
    } catch (error) {
      onError?.(error);
    }
  }
  return { run, pending: mutation.isPending, error: mutation.error, reset: mutation.reset, client };
}
