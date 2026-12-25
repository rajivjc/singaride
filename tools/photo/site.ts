import type { Plugin } from 'vite';

const RELATIVE = /(<meta (?:property="og:(?:image|url)"|name="twitter:image") content=")\.\/([^"]*")/g;

/** Turns the picture and page addresses in index.html's social tags into full ones. */
export function withSite(html: string, site: string): string {
  const base = new URL(site.includes('://') ? site : `https://${site}`).href.replace(/\/?$/, '/');
  return html.replace(RELATIVE, `$1${base}$2`);
}

/**
 * Social sites only show the picture if its address is a full one, and only whoever publishes
 * the app knows that. They give it to the build: `SITE_URL=https://example.org npm run build`.
 */
export function socialTags(site = process.env.SITE_URL): Plugin {
  return {
    name: 'social-tags',
    apply: 'build',
    transformIndexHtml(html) {
      if (site) return withSite(html, site);
      console.warn('SITE_URL is not set, so posts that link to this build will have no picture.');
      return html;
    },
  };
}
