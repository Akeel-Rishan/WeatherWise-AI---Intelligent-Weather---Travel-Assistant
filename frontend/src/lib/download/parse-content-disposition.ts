function parameters(header: string) {
  const values = new Map<string, string>();
  for (const [, name, quoted, plain] of header.matchAll(
    /;\s*([\w*-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^;]*))/gu,
  )) {
    const key = name.toLowerCase();
    if (!values.has(key))
      values.set(key, quoted !== undefined ? quoted.replace(/\\(["\\])/gu, '$1') : plain.trim());
  }
  return values;
}

function safeFilename(value: string | undefined) {
  return (
    value
      ?.split(/[/\\]/u)
      .at(-1)
      ?.replace(/[<>:"|?*\p{Cc}\p{Cf}]/gu, '')
      .trim()
      .replace(/^\.+|[. ]+$/gu, '') || undefined
  );
}

export function parseFilename(header: string | null | undefined, fallback = 'weatherwise-export') {
  if (header) {
    const fields = parameters(header);
    const extended = /^utf-8'[^']*'(.*)$/iu.exec(fields.get('filename*') ?? '');
    if (extended) {
      try {
        const decoded = safeFilename(decodeURIComponent(extended[1]));
        if (decoded) return decoded;
      } catch {
        // A malformed extended parameter can still have a valid ASCII fallback.
      }
    }
    const plain = safeFilename(fields.get('filename'));
    if (plain) return plain;
  }
  return safeFilename(fallback) ?? 'weatherwise-export';
}
