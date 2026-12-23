import { CAPABILITIES } from '../../frontend/src/content/about.js';
import { read, table } from './files.js';

export type Shot = {
  id: string;
  start: number;
  end: number;
  screen: string;
  narration: string;
  overlay: string;
  fallback: string;
};
const routes = new Set<string>([
  ...CAPABILITIES.flatMap((item) => [
    item.href,
    ...('secondary' in item ? [item.secondary.href] : []),
  ]),
  '/about',
]);
function seconds(time: string) {
  const value = /^(\d{1,2}):([0-5]\d)$/u.exec(time);
  if (!value) throw new Error('Invalid shot timestamp ' + time);
  return Number(value[1]) * 60 + Number(value[2]);
}
const words = (text: string) => text.trim().split(/\s+/u).filter(Boolean).length;
export function parseShots(source: string) {
  const cuts = source
    .split(/^## /mu)
    .slice(1)
    .map((part, index) => {
      const shots: Shot[] = part
        .split('\n')
        .filter((line) => /^\|\s*[FS]\d+\s*\|/u.test(line))
        .map((line) => {
          const [id, start, end, screen, narration, overlay, fallback] = line
            .trim()
            .slice(1, -1)
            .split('|')
            .map((value) => value.trim());
          if (!fallback || !narration || !overlay || !routes.has(screen.split(' ')[0]))
            throw new Error('Invalid demo shot ' + id);
          if (/100%|perfect accuracy|guarantee|certified|AI-powered predictions/iu.test(narration))
            throw new Error('Unsupported claim in ' + id);
          return {
            id,
            start: seconds(start),
            end: seconds(end),
            screen,
            narration,
            overlay,
            fallback,
          };
        });
      const budget = index === 0 ? [120, 270] : [60, 140];
      if (!shots.length || new Set(shots.map((shot) => shot.id)).size !== shots.length)
        throw new Error('Missing or duplicate demo shots.');
      for (const [i, shot] of shots.entries()) {
        const after = shots[i - 1]?.end ?? 0;
        if (shot.start < after || shot.start - after > 1 || shot.end <= shot.start)
          throw new Error('Overlapping or gapped shot ' + shot.id);
      }
      const total = shots.reduce((sum, shot) => sum + words(shot.narration), 0);
      const end = shots.at(-1)?.end ?? 0;
      if (end > budget[0] || total > budget[1] || (index === 0 && end < 110))
        throw new Error('Demo cut exceeds the budget.');
      return { shots, total, end };
    });
  if (cuts.length !== 2) throw new Error('The demo script needs Full and Short cuts.');
  return cuts;
}
const stamp = (seconds: number) => {
  const millis = Math.round(seconds * 1000);
  return (
    [Math.floor(millis / 3600000), Math.floor(millis / 60000) % 60, Math.floor(millis / 1000) % 60]
      .map((v) => String(v).padStart(2, '0'))
      .join(':') +
    ',' +
    String(millis % 1000).padStart(3, '0')
  );
};
export function subtitles(shots: Shot[]) {
  let index = 1;
  return (
    shots
      .flatMap((shot) => {
        const lines: string[] = [];
        let line = '';
        for (const word of shot.narration.split(/\s+/u)) {
          if (word.length > 42) throw new Error('Caption word exceeds 42 characters in ' + shot.id);
          if ((line + ' ' + word).trim().length > 42) {
            lines.push(line);
            line = word;
          } else line = (line + ' ' + word).trim();
        }
        if (line) lines.push(line);
        const groups = Array.from({ length: Math.ceil(lines.length / 2) }, (_, i) =>
          lines.slice(i * 2, i * 2 + 2),
        );
        const duration = (shot.end - shot.start) / groups.length;
        if (duration < 1) throw new Error('Subtitle cue under one second in ' + shot.id);
        return groups.map((group, i) =>
          [
            index++,
            stamp(shot.start + i * duration) + ' --> ' + stamp(shot.start + (i + 1) * duration),
            ...group,
          ].join('\n'),
        );
      })
      .join('\n\n') + '\n'
  );
}
export function buildCaptions() {
  const cuts = parseShots(read('docs/demo/script.md'));
  return new Map(
    cuts.map((cut, index) => [
      index ? 'docs/demo/demo-short.srt' : 'docs/demo/demo.srt',
      subtitles(cut.shots),
    ]),
  );
}
export function shotBudget() {
  return parseShots(read('docs/demo/script.md'))
    .map((cut, index) =>
      [
        (index ? 'Short' : 'Full') + ' · ' + cut.end + ' seconds · ' + cut.total + ' words',
        table(
          ['Shot', 'Time (s)', 'Words', 'Read at 145 wpm (s)'],
          cut.shots.map((shot) => [
            shot.id,
            shot.end - shot.start,
            words(shot.narration),
            ((words(shot.narration) * 60) / 145).toFixed(1),
          ]),
        ),
      ].join('\n'),
    )
    .join('\n\n');
}
