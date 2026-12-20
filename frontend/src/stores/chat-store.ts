import { create } from 'zustand';
import { persist, type PersistStorage } from 'zustand/middleware';
import {
  deserialize,
  serializeForStorage,
  trimToLimit,
  type ChatMessage,
  type Transcript,
} from '@/lib/chat/message-model';

type State = Transcript & {
  draft: string;
  setSession: (id: string) => void;
  addMessages: (...messages: ChatMessage[]) => void;
  updateMessages: (update: (previous: ChatMessage[]) => ChatMessage[]) => void;
  setDraft: (draft: string) => void;
  reset: () => void;
};
let lastWrite: Transcript | undefined;
const storage: PersistStorage<Transcript> = {
  getItem(name) {
    try {
      return { state: deserialize(sessionStorage.getItem(name)), version: 1 };
    } catch {
      return null;
    }
  },
  setItem(name, { state }) {
    if (lastWrite?.messages === state.messages && lastWrite?.sessionId === state.sessionId) return;
    try {
      sessionStorage.setItem(name, serializeForStorage(state));
      lastWrite = state;
    } catch {
      /* Storage may be unavailable. */
    }
  },
  removeItem(name) {
    lastWrite = undefined;
    try {
      sessionStorage.removeItem(name);
    } catch {
      /* Storage may be unavailable. */
    }
  },
};
export const useChatStore = create<State>()(
  persist(
    (set) => ({
      sessionId: null,
      messages: [],
      draft: '',
      setSession: (sessionId) => set({ sessionId }),
      addMessages: (...messages) =>
        set((state) => ({ messages: trimToLimit([...state.messages, ...messages]) })),
      updateMessages: (update) =>
        set((state) => ({ messages: trimToLimit(update(state.messages)) })),
      setDraft: (draft) => set({ draft }),
      reset: () => set({ sessionId: null, messages: [], draft: '' }),
    }),
    {
      name: 'ww-chat-v1',
      version: 1,
      skipHydration: true,
      storage,
      partialize: ({ sessionId, messages }) => ({ sessionId, messages }),
    },
  ),
);
