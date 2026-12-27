/**
 * Headers that let Cloudflare keep one copy for everyone: fresh for a minute, then for an hour still served at
 * once while a new copy is fetched. No longer than that: data goes out of date, and after an update an old page
 * asks for assets that are gone from the server. Browsers check back every time, so logging in shows at once.
 * It needs the Cache Rule in the README. Not `s-maxage`: that stops Cloudflare serving the old copy meanwhile.
 */
export const EDGE_CACHE = {
  'Cache-Control': 'no-cache',
  'Cloudflare-CDN-Cache-Control': 'max-age=60, stale-while-revalidate=3600',
};
