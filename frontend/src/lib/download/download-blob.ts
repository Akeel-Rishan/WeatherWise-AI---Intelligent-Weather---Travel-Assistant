export function saveBlob(blob: Blob, filename: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    if ('download' in anchor) {
      anchor.href = url;
      anchor.download = filename;
      anchor.hidden = true;
      document.body.append(anchor);
      try {
        anchor.click();
      } finally {
        anchor.remove();
      }
    } else {
      window.open(url, '_blank', 'noopener');
    }
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
