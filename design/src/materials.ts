import type { CanvasLight, EffectColour, ShadowLayer } from './styles.ts';
import type { ColourRole } from './tokens.ts';

export const shade = (light: string, dark: string): EffectColour => ({ light, dark });
export const white = (alpha: string): EffectColour => shade(`#ffffff${alpha}`, `#ffffff${alpha}`);
export const accent = (alpha: string): EffectColour => ({ role: 'accent', alpha });
export const tint = (role: ColourRole, light: number, dark: number): CanvasLight['colour'] => ({ role, into: 'background', weight: { light, dark } });

export const quietSans = 'Geist, system-ui, sans-serif';
export const deviceSans = '-apple-system, BlinkMacSystemFont, system-ui, Inter, sans-serif';
export const hairline = shade('#18181b14', '#ffffff12');
export const outline: ShadowLayer = { y: 0, blur: 0, spread: 1, colour: hairline };
export const contact: ShadowLayer = { y: 1, blur: 2, colour: shade('#18181b0d', '#00000000') };
export const highlight: ShadowLayer = { y: 1, blur: 0, inset: true, colour: shade('#ffffff', '#ffffff0f') };
export const sheen: ShadowLayer = { ...highlight, colour: white('30') };
