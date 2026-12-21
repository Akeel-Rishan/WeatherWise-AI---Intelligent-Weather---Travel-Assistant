import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrast, mix, overlay, parseColor } from './contrast-colors';

const css = readFileSync(resolve('src/app/globals.css'), 'utf8');

function readTokens(selector: string) {
  const result = new Map<string, string>();
  for (const block of css.matchAll(/^([^\n{}]+)\s*\{([^{}]*)\}/gm)) {
    if (block[1].trim() !== selector) continue;
    for (const token of block[2].matchAll(/--([\w-]+):\s*([^;]+);/g))
      result.set(token[1], token[2].trim());
  }
  return result;
}

type Pair = [string, string, number?];
const pairs: Pair[] = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['content-muted', 'card'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['destructive-foreground', 'destructive'],
  ['success-text', 'success-surface'],
  ['danger-text', 'danger-surface'],
  ['brand-text', 'accent'],
  ['content-muted', 'muted'],
  ['input', 'card', 3],
  ['input', 'background', 3],
  ['ring', 'card', 3],
  ['ring', 'background', 3],
  ['ring', 'accent', 3],
  ...['high', 'moderate', 'low', 'poor'].map((kind): Pair => [
    'suitability-' + kind,
    'suitability-' + kind + '-surface',
  ]),
  ...['outdoor', 'flexible', 'indoor', 'travel'].map((kind): Pair => [
    'slot-' + kind,
    'slot-' + kind + '-surface',
  ]),
  ...[1, 2, 3, 4, 5].flatMap((index): Pair[] => [
    ['compare-on', 'compare-' + index],
    ['compare-' + index, 'card', 3],
  ]),
  ...['sunny', 'rain', 'cloud', 'storm', 'snow'].map((kind): Pair => [
    'weather-' + kind,
    'card',
    3,
  ]),
];

describe('CSS color conversion', () => {
  it('returns the WCAG extrema and parses equivalent red values', () => {
    expect(contrast(parseColor('#fff'), parseColor('#000'))).toBe(21);
    expect(parseColor('hsl(0 100% 50%)')).toEqual(parseColor('#ff0000'));
    const [r, g, b] = parseColor('oklch(0.627955 0.257683 29.234)');
    expect(r).toBeCloseTo(1, 2);
    expect(g).toBeCloseTo(0, 2);
    expect(b).toBeCloseTo(0, 2);
    expect(parseColor('rgb(255 0 0 / 50%)')).toEqual([1, 0, 0, 0.5]);
    expect(overlay(parseColor('black'), parseColor('white'), 0.5)).toEqual([0.5, 0.5, 0.5, 1]);
  });
});

it('meets text and non-text contrast in both themes', () => {
  const base = readTokens(':root');
  const results = ['light', 'dark'].flatMap((theme) => {
    const tokens = theme === 'light' ? base : new Map([...base, ...readTokens('.dark')]);
    const color = (name: string) => parseColor('var(' + name + ')', tokens);
    const result = (name: string, ratio: number, min: number) => ({
      theme,
      pair: name,
      ratio,
      minimum: min,
    });
    const tintTests = ['sunny', 'rain', 'cloud', 'storm', 'snow', 'night', 'fog'].flatMap(
      (kind) => {
        const tint =
          kind === 'night'
            ? mix(color('weather-storm'), color('weather-rain'), 0.6)
            : color(kind === 'fog' ? 'content-muted' : 'weather-' + kind);
        const surface = overlay(tint, overlay(tint, color('card'), 0.04), 0.13);
        return ['foreground', 'content-muted', 'ring'].map((name) =>
          result(
            name + ' / ' + kind + ' hero',
            contrast(color(name), overlay(tint, surface, 0.18)),
            name === 'ring' ? 3 : 4.5,
          ),
        );
      },
    );
    return [
      ...pairs.map(([fg, bg, min = 4.5]) =>
        result(fg + ' / ' + bg, contrast(color(fg), color(bg)), min),
      ),
      ...tintTests,
    ];
  });
  console.table(results.map((row) => ({ ...row, ratio: row.ratio.toFixed(2) })));
  if (process.env.WRITE_CONTRAST_REPORT === '1') {
    const table = [
      '# Theme token contrast',
      '',
      '| Theme | Token pair | Ratio | Minimum |',
      '| --- | --- | ---: | ---: |',
      ...results.map(
        (row) => '| ' + [row.theme, row.pair, row.ratio.toFixed(2), row.minimum].join(' | ') + ' |',
      ),
      '',
      'Input and focus tokens identify controls. The border token is reserved for decorative separation. Hero samples composite both CSS tints and the effect opacity ceiling.',
      '',
    ];
    writeFileSync(resolve('../docs/a11y/contrast-table.md'), table.join('\n'));
  }
  expect(results.filter((row) => row.ratio < row.minimum)).toEqual([]);
});
