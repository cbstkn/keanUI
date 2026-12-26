import { inputExamples, inputGroups } from '../../../../catalogue/site/inputs.mjs';

export function examplesFor(locale: string, framework: string) {
  const lang = locale.startsWith('it') ? 'it' : 'en';
  const query = new URLSearchParams(location.search);
  const name = query.get('embed') ?? '';
  const all = name === 'inputs';
  const rows = inputExamples(lang);
  const item = Object.values(rows).find(row => row.id === name);
  const groups = all ? inputGroups(lang) : item ? [{id:item.id, name:item.label, note:'', related:null, items:[item]}] : [];
  function href(id: string) {
    const params = new URLSearchParams({framework, lang});
    for (const key of ['theme', 'style', 'brand', 'density']) {
      const value = query.get(key);
      if (value) params.set(key, value);
    }
    return '../../../#' + id + '?' + params;
  }
  function shift(start: string, end: string): string {
    const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
    const duration = (minutes(end) - minutes(start) + 1440) % 1440;
    return Math.floor(duration / 60) + ' h ' + duration % 60 + (lang === 'it' ? ' min in cantiere' : ' min on site');
  }
  const retry = lang === 'it' ? 'Invia un nuovo codice' : 'Send a new code';
  const reset = lang === 'it' ? 'Demo locale. Inserisci un nuovo codice di prova.' : 'Local demo. Enter another sample code.';
  return {groups, all, retry, reset, shift, disabled:query.get('disabled') === 'true', href};
}
