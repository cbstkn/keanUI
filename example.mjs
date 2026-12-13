/* global URLSearchParams */
import { html } from './html.mjs';
import { tags } from './guidance.mjs';

import { inputs, names } from './inputs.mjs';
export const canDisable = [...Object.keys(inputs),'button','switch','field','password-field','choices','choice','segmented-control'];

export function exampleUrl(id, state) {
  const {style,brand,theme,layout,density,disabled,stacked,collapsed,framework,lang} = state;
  const query = new URLSearchParams({embed:id,style,brand,theme,layout,density,disabled,stacked,collapsed});
  if (id === 'courtesy-page') query.set('status', state.status);
  if (id === 'carousel') query.set('pageLayout', state.pageLayout);
  if (id === 'card') {
    query.set('surface', state.surface);
    query.set('padding', state.padding);
  }
  return `examples/${framework}/${lang}/?` + query;
}

// The Angular segmented control accepts disabled on its options, the React one also on the group.
function disable(code, id, framework) {
  if (framework === 'html') return code.replace(/<keanu-web-[\w-]+/, '$& disabled');
  if (Object.hasOwn(inputs, id)) {
    const tag = framework === 'angular' ? 'keanu-' + id : names[id];
    return code.replace('<' + tag + ' ', '<' + tag + ' disabled ');
  }
  if (id === 'segmented-control') {
    return framework === 'angular'
      ? code.replaceAll('{ value:', '{ disabled: true, value:')
      : code.replace('<SegmentedControl ', '<SegmentedControl disabled ');
  }
  if (id === 'password-field') {
    code = code.replace('<keanu-password-field ', '<keanu-password-field [disabled]="true" ')
      .replace('<PasswordField ', '<PasswordField disabled ');
  }
  return code.replace(/<(?:[bB]utton|input|textarea|select)\b/g, '$& disabled');
}

export function configuredExample(item, state) {
  const {id} = item;
  const {framework, disabled, surface, padding, pageLayout, layout, stacked, collapsed} = state;
  let code = framework === 'html' ? html[tags[id]] : item[framework];
  if (!code) return '';
  if (canDisable.includes(id) && disabled === 'true') code = disable(code, id, framework);
  if (id === 'carousel' && pageLayout) code = code.replace('layout="feature"', `layout="${pageLayout}"`);
  if (id === 'card' && surface && padding) code = code.replace('surface="panel"', `surface="${surface}"`)
    .replace('padding="standard"', `padding="${padding}"`);
  if (id === 'assistant' && layout) code = code.replace('layout="chat"', `layout="${layout}"`);
  if (id === 'page-header' && stacked === 'true') code = code.replace('layout="inline"','layout="stacked"');
  if (id === 'sidebar' && collapsed === 'true') {
    code = code.replace('collapsed = false;', 'collapsed = true;')
      .replace('setCollapsed] = useState(false)', 'setCollapsed] = useState(true)');
  }
  return code;
}
