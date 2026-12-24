import { useState } from 'react';

/** Spinner state for pull-to-refresh: on until `work` settles. */
export function usePullRefresh(work: () => Promise<void>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    setRefreshing(true);
    void work().finally(() => setRefreshing(false));
  };
  return { refreshing, onRefresh };
}
