'use client';
import { useLayoutEffect, type RefObject } from 'react';
export function useAutosizeTextarea(ref: RefObject<HTMLTextAreaElement | null>, text: string) {
  useLayoutEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.style.height = 'auto';
    const line = Number.parseFloat(getComputedStyle(input).lineHeight) || 24;
    input.style.height = Math.min(input.scrollHeight, line * 6) + 'px';
    input.style.overflowY = input.scrollHeight > line * 6 ? 'auto' : 'hidden';
  }, [ref, text]);
}
