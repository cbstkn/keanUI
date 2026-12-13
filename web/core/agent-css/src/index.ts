// @keanui/agent-css: the contract of the agent interface that both adapters read (the component manifest and the text
// catalogues); the stylesheets are `./scss`, `./all.css`, `./layered.css` and `./components/*`.
export { AGENT_MANIFEST, partClass, type AdapterStatus, type AgentComponentManifest, type AgentOption } from './manifest.ts';
export { AGENT_CATALOGUES, agentMessage, type AgentCatalogue, type AgentMessageId } from './messages.ts';
