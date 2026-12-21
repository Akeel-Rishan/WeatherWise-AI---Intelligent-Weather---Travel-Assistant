export type Color = [number, number, number, number];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => clamp(c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function mix(a: Color, b: Color, amount: number): Color {
  const alpha = a[3] * amount + b[3] * (1 - amount);
  const channel = (i: 0 | 1 | 2) =>
    alpha ? (a[i] * a[3] * amount + b[i] * b[3] * (1 - amount)) / alpha : 0;
  return [channel(0), channel(1), channel(2), alpha];
}

export function overlay(foreground: Color, background: Color, opacity = 1): Color {
  const amount = foreground[3] * opacity;
  return mix([foreground[0], foreground[1], foreground[2], 1], background, amount);
}

export function contrast(a: Color, b: Color) {
  const luminance = ([r, g, b]: Color) =>
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  const left = luminance(a),
    right = luminance(b);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

export function parseColor(input: string, tokens = new Map<string, string>()): Color {
  const value = input.trim();
  if (value === 'white') return [1, 1, 1, 1];
  if (value === 'black') return [0, 0, 0, 1];
  if (value.startsWith('var(')) {
    const referenced = tokens.get(value.slice(4, -1).trim().replace(/^--/, ''));
    if (referenced) return parseColor(referenced, tokens);
  }
  if (value.startsWith('color-mix(in srgb,')) {
    const [first, second] = value.slice(18, -1).split(/,(?![^()]*\))/);
    const parts = first.trim().match(/^(.*?)\s+(\d+(?:\.\d+)?)%$/);
    if (parts && second)
      return mix(parseColor(parts[1], tokens), parseColor(second, tokens), Number(parts[2]) / 100);
  }
  if (/^#[\da-f]{3,8}$/i.test(value)) {
    const hex = value.slice(1);
    const channels = hex.length <= 4 ? [...hex].map((c) => c + c) : (hex.match(/../g) ?? []);
    const [r, g, b, a = 1] = channels.map((pair) => parseInt(pair, 16) / 255);
    return [r, g, b, a];
  }
  const fn = value.match(/^(rgb|hsl|oklch)\((.+)\)$/);
  if (fn) {
    const [x, y, z, opacity] = fn[2].split(/[\s,/]+/).filter(Boolean);
    const alpha =
      opacity === undefined ? 1 : parseFloat(opacity) / (opacity.endsWith('%') ? 100 : 1);
    if (fn[1] === 'rgb') {
      const part = (p: string) => parseFloat(p) / (p.endsWith('%') ? 100 : 255);
      return [part(x), part(y), part(z), alpha];
    }
    if (fn[1] === 'hsl') {
      const hue = (((parseFloat(x) % 360) + 360) % 360) / 30;
      const saturation = parseFloat(y) / 100,
        lightness = parseFloat(z) / 100;
      const amplitude = saturation * Math.min(lightness, 1 - lightness);
      const channel = (offset: number) => {
        const k = (offset + hue) % 12;
        return lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      };
      return [channel(0), channel(8), channel(4), alpha];
    }
    const lightness = parseFloat(x) / (x.endsWith('%') ? 100 : 1),
      chroma = parseFloat(y),
      angle = radians(parseFloat(z));
    const a = chroma * Math.cos(angle),
      b = chroma * Math.sin(angle);
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
      alpha,
    ];
  }
  throw new Error('Unsupported contrast color ' + value);
}
