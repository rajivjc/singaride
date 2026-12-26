/**
 * Cloudflare runs this for whatever isn't in dist/. In the seconds in which a new version spreads,
 * some of its servers don't have the new files yet. The rules in public/_headers would let browsers
 * keep that answer for a year, but they don't apply here.
 */
export default {
  fetch: () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } }),
};
