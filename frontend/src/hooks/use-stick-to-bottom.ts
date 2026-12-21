'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { scrollBehavior } from '@/lib/motion';

export function useStickToBottom() {
  const container = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const near = useRef(true);
  const held = useRef(false);
  const [showJump, setShowJump] = useState(false);
  const reduced = usePrefersReducedMotion();
  const onScroll = useCallback(() => {
    const element = container.current;
    if (!element) return;
    near.current = element.scrollHeight - element.clientHeight - element.scrollTop <= 80;
    if (near.current) {
      held.current = false;
      setShowJump(false);
    }
  }, []);
  const scrollToBottom = useCallback(() => {
    const element = container.current;
    if (!element) return;
    held.current = false;
    near.current = true;
    setShowJump(false);
    element.scrollTo({ top: element.scrollHeight, behavior: scrollBehavior(!reduced) });
  }, [reduced]);
  const scrollToElementTop = useCallback(
    (target: HTMLElement, force = false) => {
      const element = container.current;
      if (!element) return;
      if (!near.current && !force) {
        setShowJump(true);
        return;
      }
      held.current = true;
      const top =
        element.scrollTop +
        target.getBoundingClientRect().top -
        element.getBoundingClientRect().top -
        8;
      element.scrollTo({ top, behavior: scrollBehavior(!reduced) });
    },
    [reduced],
  );
  useEffect(() => {
    const element = container.current,
      node = content.current;
    if (!element || !node || typeof ResizeObserver === 'undefined') return;
    let last = node.scrollHeight;
    const observer = new ResizeObserver(() => {
      const height = node.scrollHeight;
      if (height > last) {
        if (held.current) held.current = false;
        else if (near.current) element.scrollTop = element.scrollHeight;
        else setShowJump(true);
      }
      last = height;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { container, content, onScroll, scrollToBottom, scrollToElementTop, showJump };
}
