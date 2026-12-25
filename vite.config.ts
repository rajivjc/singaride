import { defineConfig } from 'vitest/config';
import { socialTags } from './tools/photo/site.ts';

export default defineConfig({
  // Relative paths, so the build works from any folder on any host.
  base: './',
  // A missing tile must be a 404, not index.html.
  appType: 'mpa',
  plugins: [socialTags()],
  build: { target: 'es2023', chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.ts'] },
});
