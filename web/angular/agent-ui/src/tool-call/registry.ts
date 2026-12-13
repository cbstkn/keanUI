import { inject, InjectionToken, type InputSignal, type Provider, type Type } from '@angular/core';
import type { ToolPart } from '@keanui/agent-core';

/** A component an application draws in place of the body of a tool card: it takes the call as its `part` input. */
export interface ToolRenderer {
  readonly part: InputSignal<ToolPart>;
}

type Renderers = Readonly<Record<string, Type<ToolRenderer>>>;
type Labels = Readonly<Record<string, string>>;

const KEANU_AGENT_TOOL_RENDERERS = new InjectionToken<Renderers>('KEANU_AGENT_TOOL_RENDERERS', { providedIn: 'root', factory: () => ({}) });
const KEANU_AGENT_TOOL_LABELS = new InjectionToken<Labels>('KEANU_AGENT_TOOL_LABELS', { providedIn: 'root', factory: () => ({}) });

/**
 * The components that draw the calls of some tools, by the tool's name: `provideAgentToolRenderers({ weather:
 * WeatherCard })`. The card keeps its line (name, state) and the component replaces its body. It is given the call as
 * the stream left it: its arguments and its result are untrusted, to show as text.
 */
export function provideAgentToolRenderers(map: Renderers): Provider {
  return { provide: KEANU_AGENT_TOOL_RENDERERS, useValue: map };
}

/**
 * The names the application gives its tools, in the language of the page: `provideAgentToolLabels({ send_email:
 * $localize`Send an email` })`. A tool that has none is shown by its own name, as code.
 */
export function provideAgentToolLabels(map: Labels): Provider {
  return { provide: KEANU_AGENT_TOOL_LABELS, useValue: map };
}

/** The registered component of a tool, or none. A name from the stream is looked up as an own key only. */
export function injectToolRenderers(): (name: string) => Type<ToolRenderer> | undefined {
  const renderers = inject(KEANU_AGENT_TOOL_RENDERERS);
  return (name) => (Object.hasOwn(renderers, name) ? renderers[name] : undefined);
}

/** The label of a tool in the application's registry, or none. */
export function injectToolLabels(): (name: string) => string | undefined {
  const labels = inject(KEANU_AGENT_TOOL_LABELS);
  return (name) => (Object.hasOwn(labels, name) ? labels[name] : undefined);
}
