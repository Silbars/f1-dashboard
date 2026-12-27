import { type QueryClient, useQuery } from '@tanstack/react-query';
import { api } from './api';
import { THIS_YEAR } from './useSeason';

export const apiQuery = <T>(path: string) => ({ queryKey: [path], queryFn: () => api.get<T>(path) });

export const useApi = <T>(path: string, enabled = true) => useQuery({ ...apiQuery<T>(path), enabled });

/** Everything the home page reads. */
export const HOME_PATHS = ['/home', ...['overview', 'drivers', 'teams'].map((x) => `/seasons/${THIS_YEAR}/${x}`)];

/** Asks for the home page's data while its code is still downloading. */
export function prefetchHome(client: QueryClient, pathname: string) {
  if (pathname === '/') for (const path of HOME_PATHS) void client.prefetchQuery(apiQuery(path));
}
