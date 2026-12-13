import { readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const frameworks = new Map([
  ['react','react'],['next','react'],['@angular/core','angular'],['vue','vue'],
  ['nuxt','vue'],['svelte','svelte'],['astro','astro'],['solid-js','solid'],
]);
const tags = new Map(Object.entries({
  button:'button', submit:'button', input:'field', textarea:'field', select:'choices',
  checkbox:'choice', radio:'choice', header:'page-header', aside:'sidebar',
  progress:'progress', table:'table', dialog:'dialog', modal:'dialog', card:'card',
  pagination:'pager', badge:'status-chip', alert:'notice', toast:'notice',
  chat:'assistant', assistant:'assistant', combobox:'choices', tooltip:'tooltip',
}));
const signals = {
  forms:/<form\b|\b(?:useForm|FormGroup|FormControl|ngModel|Validators|zod)\b/i,
  data:/\b(?:fetch|axios|HttpClient|WebSocket|EventSource|useQuery|graphql)\b/,
  state:/\b(?:useState|useReducer|createStore|redux|signal|BehaviorSubject|zustand|pinia)\b/,
  accessibility:/aria-|tabindex|focusTrap|onKeyDown/i,
  i18n:/\b(?:i18n|Intl|translate|useTranslation|useIntl)\b/,
  routing:/\b(?:Router|Routes|navigate|routerLink|useParams)\b/,
  auth:/\b(?:canActivate|useSession|AuthGuard|permissions|authorize)\b/i,
};

function candidates(guide) {
  const match = new Map(tags);
  for (const [id, entry] of Object.entries(guide?.components ?? {})) {
    match.set(id, id);
    for (const {binding} of Object.values(entry.adapters ?? {})) {
      if (typeof binding === 'string') match.set(binding, id);
    }
  }
  return tag => {
    const slug = tag.replace(/([a-z])([A-Z])/g,'$1-$2').toLowerCase();
    const id = match.get(tag) ?? match.get(slug);
    const entry = id && guide?.components?.[id];
    const adapters = Object.fromEntries(Object.entries(entry?.adapters ?? {})
      .filter(([,adapter]) => typeof adapter?.binding === 'string')
      .map(([key,adapter]) => [key,adapter.binding]));
    const confidence = !id ? 'unknown' : entry && Object.values(adapters).includes(tag) ? 'binding' : 'suggestion';
    return {tag, candidate:id ?? null, confidence, adapters};
  };
}

export function inventory(root, {files,excluded}, guide) {
  if (guide && (guide.version !== 1 || !guide.components || Array.isArray(guide.components))) {
    throw new Error('Unsupported guide format. Supply a v1 component guide.');
  }
  const lookup = candidates(guide);
  const detected = new Set();
  const report = {files:files.length, excluded, manifests:[], tests:[], styles:[], routes:[], components:[],
    signals:Object.fromEntries(Object.keys(signals).map(key => [key,[]])), skipped:[]};
  for (const file of files) {
    const path = join(root,file);
    if (/\.(?:css|scss|sass|less|styl)$/i.test(file)) report.styles.push(file);
    if (/(?:^|[/.])(?:__tests__|spec|tests?|e2e|cypress|playwright|stories|cy)[/.]/.test(file)) {
      report.tests.push(file);
      continue;
    }
    if (statSync(path).size > 2 * 1024 ** 2) {
      report.skipped.push(file);
      continue;
    }
    if (basename(file) === 'package.json') {
      try {
        const manifest = JSON.parse(readFileSync(path,'utf8'));
        const dependencies = Object.keys({...manifest.dependencies,...manifest.devDependencies,...manifest.peerDependencies}).sort();
        for (const name of dependencies) if (frameworks.has(name)) detected.add(frameworks.get(name));
        report.manifests.push({file,dependencies,scripts:Object.keys(manifest.scripts ?? {}).sort()});
      } catch {
        report.skipped.push(file);
      }
    }
    if (!/\.(?:[cm]?[jt]sx?|html?|vue|svelte|astro|hbs|twig|php|erb|cshtml|razor)$/i.test(file)) continue;
    if (file.endsWith('.vue')) detected.add('vue');
    if (file.endsWith('.svelte')) detected.add('svelte');
    const source = readFileSync(path,'utf8');
    for (const [key,pattern] of Object.entries(signals)) {
      if (pattern.test(source)) report.signals[key].push(file);
    }
    const routes = new Set();
    for (const match of source.matchAll(/\bpath\s*[:=]\s*['"]([a-z0-9_/:.*[\]-]{0,256})['"]/gi)) routes.add(match[1]);
    const route = file.match(/(?:^|\/)(?:app\/(.*?)\bpage\.[jt]sx?|pages\/(.*?)\.[jt]sx?|routes\/(.*?)\+page\.svelte)$/);
    if (route) routes.add('/' + (route[1] ?? route[2] ?? route[3]).replace(/(?:\/|^)index$|\/$/,''));
    for (const path of routes) report.routes.push({file,path});
    const counts = new Map();
    for (const [,tag] of source.matchAll(/<([a-zA-Z][\w.-]{0,100})(?=[\s/>])/g)) {
      if (tags.has(tag) || /[A-Z.-]/.test(tag)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    for (const [tag,count] of counts) report.components.push({file,count,...lookup(tag)});
  }
  return {...report, frameworks:[...detected].sort()};
}
