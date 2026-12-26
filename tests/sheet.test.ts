import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { AREAS } from '../src/modules/stories/list.ts';
import { SHEET } from '../src/modules/stories/patterns.ts';

test('the sheet of tiles has room for every area, and the styles show one tile of it', () => {
  expect(Object.keys(AREAS).length).toBeLessThanOrEqual(SHEET.across * SHEET.down);
  for (const id of ['stories', 'passport']) {
    const css = readFileSync(new URL(`../src/modules/${id}/style.css`, import.meta.url), 'utf8');
    expect(css, id).toContain(`var(--stories-sheet, none) 0 0 / ${SHEET.across * 100}% ${SHEET.down * 100}%`);
  }
});
