// A neutral, general-purpose icon set, drawn inline so it follows the text colour.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ICON_NAMES, iconPath, iconSprite, iconSvg, type IconName } from '../src/index.ts';

test('the set has general-purpose icons with kebab-case names, sorted and unique', () => {
  assert.ok(ICON_NAMES.length >= 40);
  for (const name of ICON_NAMES) assert.match(name, /^[a-z]+(-[a-z]+)*$/);
  assert.deepEqual([...ICON_NAMES], [...new Set(ICON_NAMES)].sort());
  for (const name of ['close', 'search', 'check', 'menu', 'language', 'chevron-left', 'chevron-right', 'warning', 'info']) {
    assert.ok((ICON_NAMES as readonly string[]).includes(name), name);
  }
});

test('the set has the icons of an assistant on a phone: voice, media, contacts, places and the home', () => {
  const wanted = [
    'assistant', 'call', 'camera', 'contacts', 'drag-handle', 'image', 'keyboard', 'location', 'meal', 'mic',
    'mic-off', 'music', 'pause', 'play', 'receipt', 'send', 'shopping-cart', 'stock', 'stop', 'volume',
  ];
  for (const name of wanted) assert.ok((ICON_NAMES as readonly string[]).includes(name), name);
});

test('every icon is one glyph in one colour, the text colour, on the 24 px grid of its box', () => {
  for (const name of ICON_NAMES) {
    const svg = iconSvg(name);
    // One path, no colour of its own: the svg's currentColor is the only fill, and nothing strokes it.
    assert.equal(svg.match(/<path /g)?.length, 1, name);
    assert.equal(svg.match(/fill=/g)?.length, 1, name);
    assert.ok(svg.includes('fill="currentColor"'), name);
    assert.ok(!/stroke|style=|opacity|<g|<use|#[0-9a-f]{3,6}/i.test(svg), name);
    // The box 0 -960 960 960 is Material's 24 px grid at 40 units a pixel; the base styles size it to 1.5em, 24 px.
    assert.ok(svg.includes('viewBox="0 -960 960 960"'), name);
  }
});

test('a decorative icon is hidden from assistive technology and takes the text colour', () => {
  const svg = iconSvg('close');
  assert.match(
    svg,
    /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 -960 960 960" class="keanu-icon" fill="currentColor" aria-hidden="true" focusable="false"><path d="[^"]+"\/><\/svg>$/,
  );
});

test('an icon with a title is an image with that name, escaped', () => {
  const svg = iconSvg('search', { title: 'Search <all> & "more"' });
  assert.match(svg, /role="img"/);
  assert.ok(!svg.includes('aria-hidden'));
  assert.ok(svg.includes('<title>Search &lt;all&gt; &amp; &quot;more&quot;</title>'));
});

test('every icon is one path of drawing commands, nothing else', () => {
  for (const name of ICON_NAMES) {
    const [, path] = /<path d="([^"]+)"\/>/.exec(iconSvg(name)) ?? [];
    assert.match(path ?? '', /^[MmLlHhVvCcSsQqTtAaZz0-9.,\- ]+$/, name);
  }
});

test('an unknown name is an error, not an empty picture', () => {
  assert.throws(() => iconSvg('rocket' as IconName), /Unknown icon: rocket/);
});

test('fork and feedback have distinct glyphs in the inline and sprite exports', () => {
  const sprite = iconSprite();
  const drawings = new Set<string>();
  for (const name of ['fork', 'thumb-up', 'thumb-down'] as const) {
    const path = iconPath(name);
    assert.ok(iconSvg(name).includes(path));
    assert.ok(sprite.includes(`id="keanu-icon-${name}" viewBox="0 -960 960 960"><path d="${path}"`));
    drawings.add(path);
  }
  assert.equal(drawings.size, 3);
});
