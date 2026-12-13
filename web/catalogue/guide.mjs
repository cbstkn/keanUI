import { components, setup } from './components.mjs';
import { bindings } from './site/bindings.mjs';
import { guidance, tags } from './site/guidance.mjs';
import { recipes } from './site/recipes.mjs';

// Each fragment is loaded with the same two assets as the optional example.
const html = {
  field: '<keanu-web-field label="Email" name="email" type="email" required></keanu-web-field>',
  choice: '<keanu-web-choice name="archive" label="Attach CSV"></keanu-web-choice>',
  switch: '<keanu-web-switch name="digest" label="Send daily updates"></keanu-web-switch>',
  segments: `<keanu-web-segments name="interval" label="Interval" show-label>
  <label><input type="radio" value="day" checked><span>Day</span></label>
  <label><input type="radio" value="month"><span>Month</span></label>
</keanu-web-segments>`,
  button: '<keanu-web-button type="submit" variant="primary">Save</keanu-web-button>',
  header: '<keanu-web-header context="Workspace" heading="Projects"></keanu-web-header>',
  kpi: '<keanu-web-kpi label="Projects" value="8"></keanu-web-kpi>',
  notice: '<keanu-web-notice tone="success" message="Saved"></keanu-web-notice>',
  status: '<keanu-web-status tone="positive">Active</keanu-web-status>',
  progress: '<keanu-web-progress label="Upload" value="60" percentage></keanu-web-progress>',
  empty: '<keanu-web-empty kind="filtered-empty"></keanu-web-empty>',
  skeleton: '<div role="status" aria-label="Loading"><keanu-web-skeleton rows="3"></keanu-web-skeleton></div>',
  pager: '<keanu-web-pager label="Projects" total="42" page="0" size="10"></keanu-web-pager>',
  table: `<keanu-web-table label="Projects" search="Find projects"></keanu-web-table>
<script type="module">
  import './elements.mjs';
  const table = document.querySelector('keanu-web-table');
  table.options = {
    key: row => row.id,
    rows: [{ id: 'one', name: 'Atlas' }],
    columns: [{ key: 'name', header: 'Project', sortable: true }],
    size: 10,
  };
</script>`,
};

export function buildGuide(manifest) {
  function describe(example) {
    const {id, group} = example;
    const binding = bindings[id];
    const {related, when} = guidance[id];
    const {options, status, holds = []} = manifest.find(entry => entry.name === id);
    const localized = (lang, index) => ({
      name: example[lang][0], purpose: example[lang][1], when: when[index],
      automatic: binding.automatic[index], host: binding.host[index],
    });
    const adapters = {};
    for (const framework of ['angular','react']) {
      adapters[framework] = {
        binding: binding[framework], code: example[framework], preview: '#' + id + '?framework=' + framework,
      };
    }
    const tag = tags[id];
    if (tag) adapters.html = {binding:'keanu-web-' + tag, code:html[tag], demo:'elements/'};
    return [id, {
      group, it: localized('it', 0), en: localized('en', 1), related,
      recipe: binding.recipe ?? null, adapters, options, status, holds,
    }];
  }
  return {
    version: 1,
    evidence: {
      manifest: 'web/core/ui-core/src/manifest.ts',
      examples: 'web/catalogue/components.mjs',
      recipes: 'web/catalogue/site/recipes.mjs',
      html: 'web/elements/README.md',
    },
    setup: {...setup, html: '<link rel="stylesheet" href="./elements.css">\n<script type="module" src="./elements.mjs"></script>'},
    components: Object.fromEntries(components.map(describe)),
    recipes,
  };
}
