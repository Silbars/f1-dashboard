import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../lib/useMe';
import { Loading } from './States';

/** Lets the nested routes render only for a logged-in viewer; everyone else goes to the login page. */
export function RequireAuth() {
  const me = useMe();
  const location = useLocation();
  if (me.isPending) return <Loading />;
  if (!me.data) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }
  return <Outlet />;
}
