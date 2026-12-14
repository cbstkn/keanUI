import { components, setup } from './components.mjs';
import { angularFiles } from './site/example.mjs';
import { bindings } from './site/bindings.mjs';
import { guidance, tags } from './site/guidance.mjs';
import { recipes } from './site/recipes.mjs';
import { html } from './site/html.mjs';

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
    adapters.angular.files = angularFiles(example.angular);
    if (binding.angularAliases) adapters.angular.aliases = binding.angularAliases;
    if (id === 'button') adapters.angular.variant = { values: ['secondary', 'primary', 'plain', 'danger'], default: 'secondary' };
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
