// Each fragment is loaded with the same two assets as the optional example.
import { inputs } from './inputs.mjs';

function attribute(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.replaceAll('&', '&amp;').replaceAll("'", '&#39;').replaceAll('<', '&lt;');
}

export const html = {
  ...Object.fromEntries(Object.values(inputs).map(({id, label, value, config}) => [id, `<keanu-web-${id} label="${label}" name="${id}" value='${attribute(value)}'
  config='${attribute(config)}'></keanu-web-${id}>`
  ])),
  field: '<keanu-web-field label="Email" name="email" type="email" required></keanu-web-field>',
  choice: '<keanu-web-choice name="updates" label="Notification on the phone" checked></keanu-web-choice>',
  switch: '<keanu-web-switch name="sound" label="Read the answers aloud" checked></keanu-web-switch>',
  segments: `<keanu-web-segments name="period" label="Period">
  <label><input type="radio" value="day"><span>Day</span></label>
  <label><input type="radio" value="week" checked><span>Week</span></label>
  <label><input type="radio" value="month"><span>Month</span></label>
  <label><input type="radio" value="year" disabled><span>Year</span></label>
</keanu-web-segments>`,
  button: '<keanu-web-button type="button" variant="primary">New project</keanu-web-button>',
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
