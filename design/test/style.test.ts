import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { BRANDS, STYLES, THEMES, brandCss, brandScss, brandTokens, contrast, contrastFailures, defineBrand, nativeTokens, resolveTheme } from '../src/index.ts';

const modern = STYLES.filter((style) => style !== 'classic');

test('Classic preserves the keanUI token forms byte for byte', () => {
  const hashes = [
    '98847efc2f6eb0dc9213ec80d1913f29d5b0a2564c05075d7cee69efc431d473',
    '4d4395d9cfd7c015d855f75ae81442017e8928c2c66b4c1b22852cc7312d1c85',
    'e00b5d4bf130f4914a5ac311ebbafbdb185fed99a51d3717dfbe777955b9ce85',
  ];
  assert.deepEqual(BRANDS.map((brand) => createHash('sha256').update(JSON.stringify([
    brandCss(brand), brandScss(brand), resolveTheme(brand, 'light'), resolveTheme(brand, 'dark'), nativeTokens(brand),
  ])).digest('hex')), hashes);
  const input = { id: 'sample', name: 'Sample' };
  assert.equal(brandCss(defineBrand({ ...input, style: 'classic' })), brandCss(defineBrand(input)));
});

test('styles supply distinct defaults and explicit brand parameters win', () => {
  const backgrounds = new Set<string>();
  for (const style of modern) {
    const brand = defineBrand({ id: 'sample', name: 'Sample', style, radius: { large: 9 } });
    const light = resolveTheme(brand, 'light');
    assert.equal(light['radius-large'], '9px');
    assert.ok(light['tracking-display']);
    assert.deepEqual(contrastFailures(brand), []);
    backgrounds.add(brand.colours.light.background);
  }
  assert.equal(backgrounds.size, modern.length);
});

test('the contrast guard checks the composited glass against the darkest possible backdrop', () => {
  const brand = defineBrand({
    id: 'sample',
    name: 'Sample',
    style: 'haze',
    colours: {
      light: {
        background: '#ffffff', surface: '#ffffff', 'surface-subtle': '#ffffff',
        'border-control': '#949494',
      },
    },
  });
  assert.ok(contrastFailures(brand).some(({ message }) => message.includes('border-control on glass')));
});

test('changing an inherited style keeps explicit brand overrides and replaces preset defaults', () => {
  const base = defineBrand({ id: 'base', name: 'Base', style: 'ink', radius: { medium: 8 } });
  const form = defineBrand({ id: 'sample', name: 'Sample', style: 'form' }, base);
  assert.equal(form.radius.medium, 8);
  assert.equal(form.radius.large, 32);
  assert.equal(form.density, 'comfortable');
  const classic = defineBrand({ id: 'sample', name: 'Sample', style: 'classic' }, form);
  assert.equal(classic.radius.large, 12);
  assert.equal(classic.density, 'standard');
});

// Round 2: what the shared component CSS reads to make each style visibly its own. Classic declares none of these,
// so every component falls back to its classic value and classic stays as it was.
const EFFECT_TOKENS = [
  'canvas', 'surface-glass', 'blur-glass', 'edge', 'shadow-card', 'shadow-card-hover', 'shadow-raised', 'shadow-button',
  'shadow-button-hover', 'focus-glow', 'radius-control', 'radius-field', 'radius-chip', 'control-height', 'field-background',
  'button-secondary-background', 'button-secondary-border', 'hover-lift', 'press-scale', 'tab-current-background',
  'tab-current-color', 'tab-current-shadow', 'tab-radius', 'chip-dot', 'scrim-filter', 'title-fill', 'title-glow',
  'eyebrow-background', 'banner-stripe', 'toast-radius', 'bubble-background', 'caret',
];

test('each modern style declares the effect tokens the shared component CSS reads; classic declares none', () => {
  for (const style of modern) {
    const light = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style }), 'light');
    assert.deepEqual(EFFECT_TOKENS.filter((name) => light[name] === undefined), [], style);
  }
  const classic = resolveTheme(defineBrand({ id: 'sample', name: 'Sample' }), 'light');
  assert.deepEqual(EFFECT_TOKENS.filter((name) => classic[name] !== undefined), []);
});

test('display tracking never brings the letters of a title together, and controls keep the 44 px target', () => {
  for (const style of modern) {
    const light = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style }), 'light');
    assert.ok(Number.parseFloat(light['tracking-display'] ?? '') >= -0.035, `${style}: ${light['tracking-display']}`);
    assert.ok(Number.parseFloat(light['control-height'] ?? '') >= 44, `${style}: ${light['control-height']}`);
  }
});

test('modern styles differ in shape, not only in colour', () => {
  const shapes = new Set(modern.map((style) => {
    const light = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style }), 'light');
    return [light['radius-control'], light['radius-chip'], light['tab-radius']].join();
  }));
  assert.equal(shapes.size, modern.length);
});

test('the contrast guard measures text on every colour the canvas gradient reaches', () => {
  const brand = defineBrand({
    id: 'sample',
    name: 'Sample',
    style: 'haze',
    colours: { light: { accent: '#1f1f1f', 'surface-accent': '#ffffff', 'on-accent': '#ffffff', focus: '#1f1f1f', 'text-muted': '#6e6e6e' } },
  });
  // A dark accent tints the canvas towards grey: the muted text no longer reads on it.
  assert.ok(contrastFailures(brand).some(({ message }) => /text-muted on canvas/.test(message)), contrastFailures(brand).map(({ message }) => message).join('; '));
});

test('the contrast guard measures the gradient title, from the text colour to the accent, over the canvas', () => {
  const brand = defineBrand({
    id: 'sample',
    name: 'Sample',
    style: 'haze',
    colours: { dark: { accent: '#5a4a9a', 'on-accent': '#ffffff', focus: '#c9baff' } },
  });
  assert.ok(contrastFailures(brand).some(({ message }) => /title gradient/.test(message)));
});

test('every built-in brand passes the guard in every style, the canvas, glass and title included', () => {
  for (const style of modern) {
    for (const base of BRANDS) {
      const brand = defineBrand({ id: base.id, name: base.name, style }, base);
      assert.deepEqual(contrastFailures(brand).map(({ message }) => message), [], `${style}/${base.id}`);
    }
  }
});

test('paper: a fifth style with tinted rows, numbered tabs and segmented choices, held to the same guard', () => {
  const brand = defineBrand({ id: 'sample', name: 'Sample', style: 'paper' });
  const light = resolveTheme(brand, 'light');
  assert.deepEqual(EFFECT_TOKENS.filter((name) => light[name] === undefined), []);
  for (const name of ['row-tint', 'tab-number', 'segmented-track', 'paper-grain']) assert.ok(light[name], name);
  for (const base of BRANDS) assert.deepEqual(contrastFailures(defineBrand({ id: base.id, name: base.name, style: 'paper' }, base)).map(({ message }) => message), [], base.id);
});

test('the contrast guard measures the text of a row tinted by its state', () => {
  const brand = defineBrand({
    id: 'sample',
    name: 'Sample',
    style: 'paper',
    colours: { light: { 'danger-surface': '#ffb3b3', 'text-muted': '#6a6a6a', danger: '#8a0000' } },
  });
  assert.ok(contrastFailures(brand).some(({ message }) => /text-muted on danger row/.test(message)));
});

test('the contrast guard measures the eyebrow pill and the bubble of the person, whatever role fills them', () => {
  const brand = defineBrand({ id: 'sample', name: 'Sample', style: 'paper', colours: { light: { surface: '#8a8a8a' } } });
  assert.ok(contrastFailures(brand).some(({ message }) => /\(eyebrow\)/.test(message)));
});

test('Quiet and Lucid keep neutral surfaces, plain titles and one calm motion curve', () => {
  for (const style of ['quiet', 'lucid'] as const) {
    const brand = defineBrand({ id: 'sample', name: 'Sample', style });
    for (const theme of THEMES) {
      const values = resolveTheme(brand, theme);
      for (const key of ['canvas', 'title-fill', 'title-glow', 'focus-glow', 'caret-glow']) {
        assert.equal(values[key], 'none', style + '/' + key);
      }
      assert.equal(values['easing-standard'], values['easing-enter']);
      assert.equal(values['easing-standard'], values['easing-exit']);
      assert.ok(values['segmented-track']);
      assert.equal(values['surface-panel'], 'var(--keanu-color-surface)');
      if (style === 'quiet') {
        assert.equal(values['blur-glass'], 'none');
        assert.equal(values['font-weight-display'], '500');
      } else {
        assert.match(values['blur-glass'] ?? '', /blur\(/);
        assert.match(values['font-sans'] ?? '', /^-apple-system,/);
        assert.equal(values['tab-current-color'], 'var(--keanu-color-on-accent)');
        assert.equal(values['tab-current-background'], 'var(--keanu-color-accent)');
      }
    }
  }
});

test('Quiet shares an inset selection mark and readable focus across brands and themes', () => {
  for (const base of BRANDS) {
    const brand = defineBrand({ id: base.id, name: base.name, style: 'quiet' }, base);
    for (const theme of THEMES) {
      const values = resolveTheme(brand, theme);
      assert.match(values['sidebar-selection'] ?? '', /^inset [1-9]\d*px 0 0 var\(--keanu-color-accent\)$/);
      assert.equal(values['selection-shadow'], 'var(--keanu-sidebar-selection)');
      assert.equal(values['selection-ink'], 'var(--keanu-color-accent)');
      assert.equal(values['choice-fill'], 'var(--keanu-color-surface-accent)');
      assert.equal(values['dialog-divider'], 'var(--keanu-color-border)');
      assert.equal(values['choice-divider'], 'var(--keanu-row-divider)');
      const palette = brand.colours[theme];
      assert.ok(contrast(palette.focus, palette['surface-accent']) >= 3);
      if (base.id !== 'default') assert.equal(palette.accent, base.colours[theme].accent);
    }
  }
});

test('Quiet checks focus against the tint behind a checked choice', () => {
  const brand = defineBrand({ id: 'sample', name: 'Sample', style: 'quiet', colours: { light: { focus: '#8c8c8c' } } });
  assert.deepEqual(contrastFailures(brand).map(({ rule }) => [rule.foreground, rule.background]), [['focus', 'surface-accent']]);
});

test('Print keeps crisp offset shadows and numbered tabs, Orchard uses serif type and soft shapes', () => {
  const print = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style: 'print' }), 'light');
  const orchard = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style: 'orchard' }), 'light');
  assert.match(print['shadow-card'] ?? '', /[1-9]px [1-9]px 0px/);
  assert.ok(print['tab-number']);
  assert.match(orchard['font-display'] ?? '', /, serif$/);
  assert.ok(parseInt(orchard['radius-control'] ?? '') > parseInt(print['radius-control'] ?? ''));
  assert.equal(orchard['title-fill'], 'none');
});
test('Quiet and Lucid draw a distinct selection on the sidebar and the segmented control', () => {
  for (const style of ['quiet', 'lucid'] as const) {
    const brand = defineBrand({ id: 'sample', name: 'Sample', style });
    const theme = resolveTheme(brand, 'light');
    assert.equal(theme['segment-shadow'], 'var(--keanu-shadow-raised)');
    assert.match(theme['sidebar-selection'] ?? '', /var\(--keanu-color-accent\)/);
    assert.ok(theme['sidebar-solid']);
    if (style === 'lucid') {
      assert.equal(theme['sidebar-glass'], 'var(--keanu-surface-glass)');
      assert.equal(theme['sidebar-blur'], 'var(--keanu-blur-glass)');
      assert.match(theme['row-divider'] ?? '', /var\(--keanu-color-border\)/);
    } else {
      assert.equal(theme['sidebar-blur'], undefined);
    }
  }
});

test('secondary actions have a measured control edge on every surface, in all styles', () => {
  for (const style of modern) {
    for (const base of BRANDS) {
      const brand = defineBrand({ id: base.id, name: base.name, style }, base);
      for (const theme of THEMES) {
        const values = resolveTheme(brand, theme);
        const edge = values['button-secondary-border']?.match(/^var\(--keanu-(color-[a-z-]+)\)$/)?.[1];
        const shade = edge && values[edge];
        assert.ok(shade, style);
        for (const role of ['background', 'surface', 'surface-subtle']) {
          const background = values[`color-${role}`];
          assert.ok(background && contrast(shade, background) >= 3, `${style}/${base.id}/${theme}/${role}`);
        }
      }
    }
  }
});

test('Mac is a reusable visual style with a unified workspace, selected navigation and a compact title', () => {
  const mac = STYLES.find(style => style === 'mac');
  assert.ok(mac);
  for (const base of BRANDS) {
    const brand = defineBrand({ id: base.id, name: base.name, style: mac }, base);
    assert.deepEqual(contrastFailures(brand), []);
    for (const theme of THEMES) {
      const room = resolveTheme(brand, theme);
      assert.match(room['workspace-shadow'] ?? '', /shadow-3/);
      assert.equal(room['workspace-gap'], '0px');
      assert.equal(room['sidebar-current-fill'], 'var(--keanu-color-accent)');
      assert.equal(room['sidebar-current-ink'], 'var(--keanu-color-on-accent)');
      assert.match(room['sidebar-blur'] ?? '', /blur-glass/);
      assert.match(room['segmented-thumb-shadow'] ?? '', /shadow-raised/);
      assert.equal(room['tab-radius'], '8px');
      assert.equal(room['control-height'], '44px');
    }
  }
  for (const style of STYLES.filter(id => id !== mac)) {
    const other = resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style }), 'light');
    assert.equal(other['workspace-shadow'], undefined);
  }
});

test('Tide and Studio give the same records, title and composer distinct silhouettes', () => {
  for (const style of ['tide', 'studio'] as const) {
    assert.ok(STYLES.some(name => name === style));
    const brand = defineBrand({ id: 'preview', name: 'Preview', style });
    for (const scheme of THEMES) {
      const room = resolveTheme(brand, scheme);
      assert.equal(room['radius-control'], style === 'tide' ? '9999px' : '5px');
      assert.equal(room['record-ratio'], style === 'tide' ? '1' : '3 / 2');
      assert.equal(room['composer-radius'], style === 'tide' ? '28px' : '6px');
      assert.ok(parseFloat(room['font-size-display-phone'] ?? '') >= 2);
    }
  }
});

test('the six application styles distinguish composition, type and controls on the same brand', () => {
  const values = (id: string) => {
    const style = STYLES.find(name => name === id);
    assert.ok(style, id);
    return resolveTheme(defineBrand({ id: 'preview', name: 'Preview', style }), 'light');
  };
  const names = ['expressive', 'fluent', 'linear', 'spatial', 'editorial', 'ai-native'];
  const styles = names.map(values);
  assert.equal(new Set(styles.map(style => style['record-size'])).size, names.length);
  assert.equal(new Set(styles.map(style => style['composer-radius'])).size, names.length);
  assert.match(values('expressive')['press-radius'] ?? '', /px/);
  assert.match(values('fluent')['sidebar-selection'] ?? '', /inset/);
  assert.equal(values('linear')['record-pad'], 'var(--keanu-space-1)');
  assert.match(values('spatial')['record-glass'] ?? '', /surface-glass/);
  assert.match(values('editorial')['record-font'] ?? '', /font-display/);
  assert.match(values('ai-native')['composer-shadow'] ?? '', /color-accent/);
  for (const style of STYLES) {
    const entries = brandTokens(defineBrand({ id: 'example', name: 'Example', style }));
    assert.equal(new Set(entries.map(token => token.name)).size, entries.length, style);
  }
});
