// The styles of the React gallery are the Angular gallery's: its global styles with one line changed (the set's styles
// from @keanui/ui-css, which @keanui/ui ships), then the styles of its frame component, global here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the styles differ from the Angular gallery by the one line that names where the styles of the set come from', () => {
  const from = "@use '@keanui/ui/scss' as ui;";
  const gallery = read('../../../angular/gallery/src/_gallery.scss');
  assert(gallery.includes(from));
  assert.equal(read('../src/_gallery.scss'), gallery.replace(from, "@use '@keanui/ui-css/scss' as ui;"));
  const frame = /styles: `\n([\s\S]*?)\n {2}`,/.exec(read('../../../angular/gallery/src/app.ts'))?.[1];
  assert(frame, 'no styles in the frame of the Angular gallery');
  // Both sheets, unlayered and layered, end with the styles of the frame, the component styles of app.ts there.
  for (const sheet of ['styles.scss', 'layered.scss']) {
    const expected = [
      read(`../../../angular/gallery/src/${sheet}`),
      "// The styles of the frame, the component styles of the Angular gallery's app.ts.",
      frame.replace(/^ {4}/gm, '') + '\n',
    ].join('\n');
    assert.equal(read(`../src/${sheet}`), expected, sheet);
  }
});

test('no stylesheet of the CDK: the overlays are placed by the set itself', () => {
  assert.doesNotMatch(read('../src/styles.scss'), /@angular|cdk/);
});
