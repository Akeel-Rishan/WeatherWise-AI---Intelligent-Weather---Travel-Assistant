import { randomUUID } from 'node:crypto';
import type { ResolvedLocationSummary } from '../tools/types.js';
import type { Preference, TripType } from '../../travel/config/trip-types.js';
import type { ActivityId } from '../../activities/activity-profiles.js';

export type Focus = {
  location: ResolvedLocationSummary | null;
  when: string | null;
  activity: string | null;
  comparisonPlaces?: string[];
  tripType?: TripType;
  tripActivities?: ActivityId[];
  tripPreferences?: Preference[];
  tripTravelDays?: boolean;
};
export type ChatTurn = { userText: string; assistantText: string; toolDigest: string; at: string };
export type Session = {
  id: string;
  touchedAt: number;
  busy: boolean;
  turns: ChatTurn[];
  focus: Focus;
  pending: ResolvedLocationSummary[];
  pendingComparisonPlace?: string;
};
export interface SessionStore {
  get(id: string): Session | undefined;
  create(): Session | undefined;
  touch(session: Session): void;
  delete(id: string): boolean;
  readonly size: number;
}

export function tryAcquire(session: Session) {
  if (session.busy) return undefined;
  session.busy = true;
  return () => {
    session.busy = false;
  };
}

export function createSessionStore({
  ttlMs,
  maxSessions,
  now = Date.now,
  sweepEvery = 60_000,
}: {
  ttlMs: number;
  maxSessions: number;
  now?: () => number;
  sweepEvery?: number;
}) {
  const sessions = new Map<string, Session>();
  function sweep() {
    for (const [id, session] of sessions)
      if (!session.busy && now() - session.touchedAt >= ttlMs) sessions.delete(id);
  }
  const timer = setInterval(sweep, sweepEvery).unref();
  const store: SessionStore = {
    get(id) {
      const session = sessions.get(id);
      if (!session?.busy && session && now() - session.touchedAt >= ttlMs) {
        sessions.delete(id);
        return undefined;
      }
      return session;
    },
    create() {
      sweep();
      if (sessions.size >= maxSessions) {
        const idle = Array.from(sessions.values()).find((session) => !session.busy);
        if (!idle) return undefined;
        sessions.delete(idle.id);
      }
      const session: Session = {
        id: randomUUID(),
        touchedAt: now(),
        busy: false,
        turns: [],
        focus: { location: null, when: null, activity: null },
        pending: [],
      };
      sessions.set(session.id, session);
      return session;
    },
    touch(session) {
      if (sessions.get(session.id) !== session) return;
      session.touchedAt = now();
      sessions.delete(session.id);
      sessions.set(session.id, session);
    },
    delete: (id) => sessions.delete(id),
    get size() {
      sweep();
      return sessions.size;
    },
  };
  return {
    get: store.get,
    create: store.create,
    touch: store.touch,
    delete: store.delete,
    get size() {
      return store.size;
    },
    dispose: () => clearInterval(timer),
  };
}
