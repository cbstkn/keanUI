/** Colours written `#rrggbb`, and the WCAG contrast ratio between two of them. */

export const HEX_COLOUR = /^#[0-9a-f]{6}$/;

/** Relative luminance of `#rrggbb`, as WCAG defines it. */
export function luminance(colour: string): number {
  const channel = (offset: number): number => {
    const value = parseInt(colour.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** The WCAG contrast ratio of two `#rrggbb` colours, from 1 to 21. */
export function contrast(one: string, other: string): number {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/** An sRGB blend on the same eight-bit channels used by the exported palettes. */
export function mixRgb(one: string, other: string, weight: number): string {
  const channel = (offset: number): string => {
    const first = parseInt(one.slice(offset, offset + 2), 16);
    const second = parseInt(other.slice(offset, offset + 2), 16);
    return Math.round(first * weight + second * (1 - weight)).toString(16).padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}
