export function cleanText(value: string) {
  return value
    .replace(/\s+/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/ +/gu, ' ')
    .trim();
}

export function sanitizeUntrustedText(value: string, maxLen = 200) {
  const characters = Array.from(cleanText(value));
  const text =
    characters.length <= maxLen
      ? characters.join('')
      : maxLen <= 0
        ? ''
        : characters
            .slice(0, maxLen - 1)
            .join('')
            .trimEnd() + '…';
  return { text, untrusted: true as const };
}

export function untrustedOrNull(value: string | null | undefined) {
  return value == null ? null : sanitizeUntrustedText(value);
}
