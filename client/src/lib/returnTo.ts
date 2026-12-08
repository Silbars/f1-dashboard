const FALLBACK = '/';

export function readReturnTo(search: string): string {
  const value = new URLSearchParams(search).get('returnTo');
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return FALLBACK;
  try {
    const url = new URL(value, 'https://dashboard.invalid');
    if (url.origin !== 'https://dashboard.invalid' || url.pathname.startsWith('//')) return FALLBACK;
  } catch {
    return FALLBACK;
  }
  return value;
}

export function destinationSearch(returnTo: string): string {
  return returnTo === FALLBACK ? '' : `?returnTo=${encodeURIComponent(returnTo)}`;
}

export function loginPath(returnTo: string): string {
  return `/login${destinationSearch(returnTo)}`;
}
