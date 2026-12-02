import { useEffect, useState } from 'react';
import type { FunctionArgs, FunctionReference, FunctionReturnType } from 'convex/server';
import { convex, toApiError, type ApiError } from './client';

/*
 * Live data: a screen subscribes to a backend query and re-renders whenever the answer changes, for example when a
 * GIV officer replies or moves the student's registration on.
 */
type LiveState<T> = { data: T | undefined; error: ApiError | null };

/** Subscribes to a query. Pass `null` as args to wait (e.g. until signed in). */
export function useLive<Q extends FunctionReference<'query'>>(query: Q, args: FunctionArgs<Q> | null): LiveState<FunctionReturnType<Q>> {
  const key = args === null ? null : JSON.stringify(args);
  const [state, setState] = useState<LiveState<FunctionReturnType<Q>>>({ data: undefined, error: null });

  useEffect(() => {
    setState({ data: undefined, error: null });
    if (key === null) return;
    const watch = convex.watchQuery(query, JSON.parse(key) as FunctionArgs<Q>);
    const read = () => {
      try {
        const data = watch.localQueryResult();
        if (data !== undefined) setState({ data, error: null });
      } catch (e) {
        setState((s) => ({ data: s.data, error: toApiError(e) }));
      }
    };
    read();
    return watch.onUpdate(read);
  }, [query, key]);

  return state;
}
