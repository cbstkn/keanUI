// Additional patterns, including controls embedded in a larger component. See docs/research/2026-12/ui-gaps.md.
// A link describes the interaction. Only the local evidence and the two public APIs determine availability.
const upstream = (repo, path, branch = 'main') => `https://github.com/${repo}/blob/${branch}/${path}`;
const assistant = path => upstream('assistant-ui/assistant-ui', `apps/docs/content/docs/${path}.mdx`);
const elements = name => upstream('vercel/ai-elements', `packages/elements/src/${name}.tsx`);
const aria = name => upstream('adobe/react-spectrum', `packages/react-aria-components/src/${name}.tsx`);
const material = name => upstream('mui/material-ui', `docs/data/material/components/${name}/${name}.md`, 'master');
const rad = name => upstream('radix-ui/primitives', `packages/react/${name}/src/${name}.tsx`);
const apg = name => upstream('w3c/aria-practices', `content/patterns/${name}/${name}-pattern.html`);
const gov = (name, file = 'README.md') => upstream('alphagov/govuk-frontend', `packages/govuk-frontend/src/govuk/components/${name}/${file}`);
const fluent = path => upstream('microsoft/fluentui', `packages/react-components/react-${path}`, 'master');
const protocol = upstream('ag-ui-protocol/ag-ui', 'docs/concepts/events.mdx');
const entry = (group, id, it, en, source, status = 'planned', evidence = null, component = null) =>
  ({ id, group, it, en, status, component, source, evidence });
const chat = (id, it, en, source) =>
  entry('Agent', id, it, en, source, 'shared', 'web/angular/ui/src/assistant/assistant.ts', 'assistant');
const agent = (id, it, en, source, file, shared = false) =>
  entry('Agent', id, it, en, source, shared ? 'shared' : 'angular', `web/angular/agent-ui/src/${file}.ts`);

const prime = feature => `https://primeng.org/${feature}`;
const angularMaterial = feature => `https://material.angular.dev/components/${feature}/overview`;

export const extensions = [
  // Audited against public package entry points. Related primitives are not complete controls.
  entry('Data display', 'list-panel', 'Elenco a righe su scheda', 'Grouped list panel', angularMaterial('list'),
    'core', 'web/core/ui-css/scss/_surfaces.scss'),
  entry('Choice', 'selection-list', 'Elenco con selezione da tastiera', 'Keyboard selection list', angularMaterial('list')),
  entry('Layout', 'tile-grid', 'Griglia a riquadri di dimensioni variabili', 'Spanning tile grid', angularMaterial('grid-list')),
  entry('Inputs', 'rich-text', 'Editor di testo formattato', 'Rich text editor', prime('editor')),
  entry('Inputs', 'inline-edit', 'Modifica sul posto con annullamento', 'Inline edit with cancel', prime('inplace')),
  entry('Inputs', 'input-mask', 'Maschera di inserimento', 'Input mask', prime('inputmask')),
  entry('Choice', 'knob', 'Regolatore radiale', 'Rotary input', prime('knob')),
  entry('Choice', 'tree-select', 'Selettore ad albero', 'Tree select', prime('treeselect')),
  entry('Choice', 'cascade-select', 'Scelta a cascata', 'Cascading selection', prime('cascadeselect')),
  entry('Data display', 'org-chart', 'Organigramma', 'Organization chart', prime('organizationchart')),
  entry('Data display', 'image-compare', 'Confronto di immagini con cursore', 'Image comparison slider', prime('imagecompare')),
  entry('Navigation', 'scroll-top', 'Torna in alto', 'Scroll to top', prime('scrolltop')),
  entry('Navigation', 'panel-menu', 'Menu di navigazione a sezioni', 'Collapsible navigation sections', prime('panelmenu')),
  entry('Overlays', 'confirm-popover', 'Conferma accanto al comando', 'Anchored confirmation', prime('confirmpopup')),
  // A single row per task. The host owns history, persistence and side effects.
  chat('assistant-sidecar', 'Assistente affiancato', 'Assistant side panel', upstream('CopilotKit/CopilotKit', 'README.md')),
  chat('assistant-launcher', 'Assistente riducibile a icona', 'Floating assistant launcher', assistant('primitives/assistant-modal')),
  chat('turn-editor', 'Modifica del messaggio inviato', 'Sent message editor', assistant('guides/editing')),
  chat('reply-branches', 'Confronto tra risposte alternative', 'Response branch picker', assistant('primitives/branch-picker')),
  chat('reply-feedback', 'Valutazione della risposta', 'Answer feedback', assistant('primitives/action-bar')),
  chat('activity-summary', 'Riepilogo pubblico delle operazioni', 'Public activity summary', assistant('guides/part-grouping')),

  // Below the public assistant, some behaviours are currently specific to the Angular AG-UI adapter.
  agent('jump-to-latest', 'Vai al messaggio più recente', 'Jump to latest message', assistant('primitives/thread'), 'messages/messages'),
  agent('earlier-messages', 'Caricamento dei messaggi precedenti', 'Earlier message loader', assistant('primitives/thread'), 'messages/messages'),
  agent('turn-recovery', 'Recupero di una risposta interrotta', 'Interrupted reply recovery', assistant('primitives/error'), 'message/message', true),
  agent('tool-widget', 'Componente registrato per uno strumento', 'Registered tool renderer', assistant('tools/tool-ui'), 'tool-call/registry'),
  agent('interrupt-form', 'Modulo di chiarimento durante una richiesta', 'In-conversation question form', assistant('tools/tool-approvals'), 'approval/approval', true),
  agent('batch-decisions', 'Invio congiunto di più decisioni', 'Batch decision review', protocol, 'thread/thread', true),
  agent('argument-editor', 'Proposta di modifica dei parametri', 'Tool argument amendment editor', assistant('tools/tool-approvals'), 'approval/approval', true),
  entry('Agent', 'resume-stream', 'Ripresa del flusso dopo la disconnessione', 'Stream resumption', assistant('guides/resumable-streams'), 'core', 'web/core/agent-core/src/controller.ts'),
  entry('Agent', 'token-usage', 'Consumo di token per esecuzione', 'Run token usage', assistant('guides/message-timing'), 'core', 'web/core/agent-core/src/reduce.ts'),
  entry('Agent', 'delegation-map', 'Associazione tra operazioni e agenti delegati', 'Subagent attribution', assistant('tools/multi-agent'), 'core', 'web/core/agent-core/src/reduce.ts'),

  // Navigation between conversations, composing and inspecting a response.
  entry('Agent', 'conversation-history', 'Archivio delle conversazioni', 'Conversation history manager', assistant('primitives/thread-list')),
  entry('Agent', 'quote-selection', 'Citazione del testo selezionato', 'Quote selection toolbar', assistant('primitives/selection-toolbar')),
  entry('Agent', 'mention-picker', 'Selettore delle menzioni', 'Mention picker', assistant('guides/mentions')),
  entry('Agent', 'slash-commands', 'Menu dei comandi con barra', 'Slash command menu', assistant('guides/slash-commands')),
  entry('Agent', 'input-recall', 'Richiamo dei messaggi inviati', 'Composer input history', assistant('guides/input-history')),
  entry('Agent', 'model-selector', 'Selettore del modello', 'Model selector', elements('model-selector')),
  entry('Agent', 'message-queue', 'Coda dei messaggi da inviare', 'Outgoing message queue', elements('queue')),
  entry('Agent', 'answer-export', 'Esportazione della risposta in Markdown', 'Markdown answer export', assistant('primitives/action-bar')),
  entry('Agent', 'execution-plan', 'Piano delle operazioni', 'Execution plan', elements('plan')),
  entry('Agent', 'artifact-viewer', 'Anteprima del documento generato', 'Generated document viewer', elements('artifact')),
  entry('Agent', 'checkpoint-restore', 'Ripristino di un punto di controllo', 'Checkpoint restore', elements('checkpoint')),
  entry('Agent', 'code-viewer', 'Blocco di codice con evidenziazione e copia', 'Highlighted code viewer with copy', elements('code-block')),
  entry('Agent', 'math-renderer', 'Formule matematiche impaginate', 'Typeset equations', assistant('guides/latex')),
  entry('Agent', 'dictation', 'Dettatura del messaggio', 'Message dictation', assistant('guides/dictation')),
  entry('Agent', 'answer-speech', 'Lettura ad alta voce', 'Read answer aloud', assistant('guides/speech')),
  entry('Agent', 'voice-session', 'Conversazione vocale in tempo reale', 'Live voice conversation', assistant('guides/voice')),
  entry('Agent', 'timed-transcript', 'Trascrizione sincronizzata con l’audio', 'Synchronized transcript', elements('transcription')),

  // General UI. Where a semantic element suffices, the gap may need documentation and CSS only.
  entry('Actions', 'split-button', 'Azione principale con menu di alternative', 'Split button', fluent('button/library/src/components/SplitButton/SplitButton.tsx')),
  entry('Actions', 'toolbar', 'Barra degli strumenti da tastiera', 'Keyboard toolbar', rad('toolbar')),
  entry('Actions', 'speed-dial', 'Menu rapido di azioni mobili', 'Speed dial', material('speed-dial')),
  entry('Inputs', 'password-reveal', 'Campo password con visibilità regolabile', 'Password reveal field', gov('password-input', 'password-input.mjs'),
    'shared', 'web/angular/ui/src/forms/password-field.ts', 'password-field'),
  entry('Inputs', 'character-count', 'Contatore dei caratteri residui', 'Remaining character count', gov('character-count')),
  entry('Inputs', 'color-picker', 'Selettore di colore', 'Colour picker', aria('ColorPicker')),
  entry('Choice', 'listbox', 'Elenco a selezione diretta', 'Listbox', apg('listbox')),
  entry('Choice', 'rating', 'Valutazione su scala', 'Rating scale', material('rating')),
  entry('Choice', 'transfer-list', 'Trasferimento tra due elenchi', 'Transfer list', material('transfer-list')),
  entry('Navigation', 'bottom-navigation', 'Navigazione inferiore', 'Bottom navigation', material('bottom-navigation')),
  entry('Navigation', 'skip-link', 'Collegamento per saltare al contenuto', 'Skip to content link', gov('skip-link')),
  entry('Overlays', 'guided-tip', 'Guida contestuale a più passaggi', 'Teaching popover', fluent('teaching-popover/library/src/index.ts')),
  entry('Feedback', 'meter', 'Indicatore di un valore entro limiti', 'Bounded value meter', apg('meter')),
  entry('Feedback', 'cookie-consent', 'Gestione del consenso ai cookie', 'Cookie consent banner', gov('cookie-banner'),
    'shared', 'web/angular/ui/src/consent/consent.ts', 'consent'),
  entry('Screens', 'courtesy-page', 'Pagine di cortesia e recupero', 'Courtesy and recovery pages',
    'https://design-system.service.gov.uk/patterns/page-not-found-pages/',
    'shared', 'web/angular/ui/src/pages/courtesy-page.ts', 'courtesy-page'),
  entry('Data display', 'editable-grid', 'Griglia con celle modificabili', 'Editable data grid', apg('grid')),
  entry('Data display', 'treegrid', 'Tabella gerarchica espandibile', 'Treegrid', apg('treegrid')),
  entry('Data display', 'column-resize', 'Ridimensionamento delle colonne', 'Resizable table columns', aria('Table')),
  entry('Data display', 'task-list', 'Elenco di attività con stato', 'Task list with completion states', gov('task-list')),
  entry('Data display', 'feed', 'Flusso di articoli a caricamento progressivo', 'Article feed', apg('feed')),
  entry('Data display', 'image-list', 'Raccolta di immagini', 'Image collection', material('image-list')),
  entry('Data display', 'term-list', 'Elenco di termini e valori', 'Term and value list', gov('summary-list'), 'core', 'web/core/ui-css/scss/_layout.scss'),
  entry('Layout', 'adaptive-overflow', 'Comandi in eccesso raggruppati', 'Adaptive overflow menu', fluent('overflow/library/src/index.ts')),
  entry('Layout', 'virtualized-collection', 'Elenco virtualizzato', 'Virtualized collection', aria('Virtualizer')),
  {...entry('Layout', 'reorder', 'Riordino accessibile degli elementi', 'Accessible drag and reorder', aria('DragAndDrop'),
    'core', 'web/core/ui-core/src/interactions.ts'), recipe: 'reorder'},
  entry('Layout', 'aspect-ratio', 'Contenitore a proporzioni fisse', 'Aspect ratio container', rad('aspect-ratio')),
  entry('Layout', 'visually-hidden', 'Testo per lettori di schermo', 'Visually hidden text', rad('visually-hidden'), 'core', 'design/scss/_base.scss'),
];
