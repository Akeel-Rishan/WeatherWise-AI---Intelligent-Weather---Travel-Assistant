'use client';

import { useLayoutEffect } from 'react';

type AuthWindow = Window & { gm_authFailure?: () => void };
const subscribers = new Set<() => void>();
let removeHandler: (() => void) | undefined;

export function useMapsAuthFailure(onFailure: () => void) {
  useLayoutEffect(() => {
    if (!subscribers.size) {
      const host: AuthWindow = window;
      const previous = host.gm_authFailure;
      const notify = () => {
        subscribers.forEach((callback) => callback());
        previous?.call(host);
      };
      host.gm_authFailure = notify;
      removeHandler = () => {
        if (host.gm_authFailure !== notify) return;
        if (previous) host.gm_authFailure = previous;
        else delete host.gm_authFailure;
      };
    }
    subscribers.add(onFailure);
    return () => {
      subscribers.delete(onFailure);
      if (!subscribers.size) {
        removeHandler?.();
        removeHandler = undefined;
      }
    };
  }, [onFailure]);
}
