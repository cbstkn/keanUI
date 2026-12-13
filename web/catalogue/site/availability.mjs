// Classify each historical task independently of its destination. Several native examples
// run in both galleries but provide shared CSS only, while some adapters have no live URL.
const exceptions = {
  Actions: { 'Toggle': 'core' },
  Inputs: {
    'Form layout and validation': 'shared',
    'Combobox / autocomplete': 'core', 'File upload / dropzone': 'core',
    'Field': 'core', 'Text input': 'core', 'Textarea': 'core', 'Select': 'core' },
  Choice: { 'Checkbox': 'core', 'Radio': 'core', 'Switch': 'core' },
  Navigation: { 'Tabs': 'core' },
  Feedback: { 'Error state': 'shared' },
  'Data display': { 'Status dot': 'core', 'Badge': 'core', 'Date and reference formats': 'shared' },
  Layout: { 'Top bar': 'core' },
  Agent: { 'Attachments': 'shared', 'Citation': 'shared', 'Markdown': 'shared', 'Activity': 'shared' },
};

export function availability(group, name, item) {
  // Suggestions has both a shared assistant preview and a specialized Angular pattern.
  return exceptions[group]?.[name] ?? (item.component ? 'shared' : item.pattern ? 'angular' : 'study');
}
