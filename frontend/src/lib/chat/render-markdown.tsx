import { Fragment, type ReactNode } from 'react';

function inline(text: string) {
  return text
    .split(/(\*\*[^*\n]+\*\*|__[^_\n]+__)/g)
    .filter(Boolean)
    .map((part, i) =>
      /^\*\*[^*\n]+\*\*$|^__[^_\n]+__$/.test(part) ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      ),
    );
}
const item = /^\s*([-*]|\d+\.)\s+(.+)$/;
export function renderChatMarkdown(text: string): ReactNode[] {
  const output: ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let numbered = false;
  const flushParagraph = () => {
    if (paragraph.length) {
      output.push(
        <p key={output.length}>
          {paragraph.map((line, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {inline(line)}
            </Fragment>
          ))}
        </p>,
      );
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      const Tag = numbered ? 'ol' : 'ul';
      output.push(
        <Tag className={numbered ? 'list-decimal' : 'list-disc'} key={output.length}>
          {list.map((line, i) => (
            <li key={i}>{inline(line)}</li>
          ))}
        </Tag>,
      );
      list = [];
    }
  };
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    const match = item.exec(line);
    if (match) {
      flushParagraph();
      const ordered = /^\d/.test(match[1]);
      if (list.length && ordered !== numbered) flushList();
      numbered = ordered;
      list.push(match[2]);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return output;
}
