/**
 * Lists the stories whose facts nobody has read on the source page yet, with what each
 * one says and where to read it.
 *
 *     node tools/stories/unread.ts
 */
import { STORIES } from '../../src/modules/stories/list.ts';
import { NOTES, READ, SOURCES } from './sources.ts';

const left = STORIES.filter(({ id }) => !READ[id]);
for (const { id, title, text } of left) {
  console.log(`${id}: ${title}\n  ${text}`);
  if (NOTES[id]) console.log(`  Note: ${NOTES[id]}`);
  for (const link of SOURCES[id] ?? []) console.log(`  ${link}`);
  console.log();
}
console.log(`${STORIES.length - left.length} of ${STORIES.length} read on the page, ${left.length} to go.`);
