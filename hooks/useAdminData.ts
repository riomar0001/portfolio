"use client";

import { useCallback, useEffect, useState } from "react";
import type { Page } from "@/types/activity";

/** Loads admin data once, with a manual refresh. `load` must be a stable reference (e.g. a Server Action). */
export function useAdminData<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({
    data: null,
    loading: true,
    error: null,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    load()
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((err: Error) => alive && setState((s) => ({ ...s, loading: false, error: err.message })));
    return () => {
      alive = false;
    };
  }, [load, version]);

  const refresh = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    setVersion((v) => v + 1);
  }, []);

  return { ...state, refresh };
}

/** Numbered pages (10 rows each) of a log, newest first. The previous page stays visible while the next loads. */
export function usePagedLog<T>(fetchPage: (page: number) => Promise<Page<T>>) {
  const [page, setPage] = useState(1);
  const load = useCallback(() => fetchPage(page), [fetchPage, page]);
  const { data, loading, error, refresh } = useAdminData(load);

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const goTo = useCallback((next: number) => setPage(Math.max(1, next)), []);

  return {
    rows: data?.rows ?? [],
    page: data?.page ?? page,
    pageCount,
    total: data?.total ?? 0,
    loading,
    error,
    refresh,
    goTo,
  };
}
