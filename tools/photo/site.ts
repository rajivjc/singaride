import type { Plugin } from 'vite';
import { LANDMARKS, type Landmark } from '../../src/modules/photo/landmarks.ts';
import { linkTo } from '../../src/modules/photo/link.ts';

const RELATIVE = /(<meta (?:property="og:(?:image|url)"|name="twitter:image") content=")\.\/([^"]*")/g;

const folder = (site: string): string => new URL(site.includes('://') ? site : `https://${site}`).href.replace(/\/?$/, '/');

/** Turns the picture and page addresses in index.html's social tags into full ones. */
export function withSite(html: string, site: string): string {
  return html.replace(RELATIVE, `$1${folder(site)}$2`);
}

const escaped = (text: string): string => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * The page of a landmark. Social sites read its tags. Everyone else goes straight on to the ride:
 * to the exact spot if the link has one, or else to the landmark.
 */
export function landmarkPage({ slug, place, alt, time }: Landmark, site?: string): string {
  const base = site ? folder(site) : '../';
  const { search } = new URL(linkTo('https://example.org/', { x: place.x, y: place.y ?? 0, z: place.z, heading: place.heading, time }));
  // Without a height, the ride finds the ground by itself.
  const spot = place.y === undefined ? search.replace(/(at=[^,&]+,[^,&]+),[^&]*/, '$1') : search;
  const title = escaped(`${place.name} · Ride Around Singapore`);
  const about = escaped(`${place.about}. Ride a bike there in your browser.`);
  const picture = `${base}photo/places/${slug}.jpg`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <meta name="description" content="${about}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Ride Around Singapore" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${about}" />
    <meta property="og:url" content="${base}${slug}/" />
    <meta property="og:image" content="${picture}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escaped(alt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${about}" />
    <meta name="twitter:image" content="${picture}" />
    <meta name="theme-color" content="#00694b" />
    <script>
      // Social sites add words of their own to links, so only a spot counts.
      location.replace('../' + (/[?&]at=/.test(location.search) ? location.search : ${JSON.stringify(spot)}));
    </script>
    <style>body { margin: 0; background: #00694b } a { display: block; padding: 2em; color: #fff; font: 600 1.2em sans-serif }</style>
  </head>
  <body>
    <noscript><a href="../${escaped(spot)}">Ride to ${escaped(place.name)}</a></noscript>
  </body>
</html>
`;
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

/** Adds a page for each landmark to the build, and to `npm run dev`. */
export function landmarkPages(site = process.env.SITE_URL): Plugin {
  return {
    name: 'landmark-pages',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? '/', 'http://x').pathname;
        const found = LANDMARKS.find(({ slug }) => path === `/${slug}/`);
        if (!found) return next();
        response.setHeader('content-type', 'text/html');
        response.end(landmarkPage(found));
      });
    },
    generateBundle() {
      for (const landmark of LANDMARKS) {
        this.emitFile({ type: 'asset', fileName: `${landmark.slug}/index.html`, source: landmarkPage(landmark, site) });
      }
    },
  };
}
