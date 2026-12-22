export function normalizeOrigin(value: string): string | undefined {
  if (!/^https?:\/\/[^/?#\\,\s]+\/?$/iu.test(value)) return;
  try {
    const url = new URL(value);
    if (!url.username && !url.password) return url.origin;
  } catch {
    return;
  }
}

export function configuredOrigins(list: string) {
  return list.split(',').map((entry) => normalizeOrigin(entry.trim()));
}

const previewPattern = /^\^https:\/\/[a-z0-9-]+-\[a-z0-9-\]\+-[a-z0-9-]+\\\.vercel\\\.app\$$/u;

export function validPreviewPattern(pattern: string | undefined) {
  return Boolean(pattern && previewPattern.test(pattern));
}

export function originPolicy(list: string, previews: boolean, pattern: string | undefined) {
  const allowed = new Set(configuredOrigins(list));
  const preview =
    previews && pattern && validPreviewPattern(pattern) ? new RegExp(pattern, 'u') : null;
  return (header: string) => {
    const origin = normalizeOrigin(header);
    return Boolean(origin && (allowed.has(origin) || preview?.test(origin)));
  };
}
