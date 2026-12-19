import { create } from 'zustand';

type HistoryUiState = {
  savedSignatures: Record<string, { id: string }>;
  markSaved: (signature: string, id: string) => void;
  isSaved: (signature: string) => boolean;
  unmarkSavedById: (id: string) => void;
  replaceSavedSignature: (id: string, newSignature: string) => void;
};

// Session-only Explorer state. Saved records are read from the API.
export const useHistoryUiStore = create<HistoryUiState>((set, get) => ({
  savedSignatures: {},
  markSaved: (signature, id) =>
    set(({ savedSignatures }) => ({
      savedSignatures: { ...savedSignatures, [signature]: { id } },
    })),
  isSaved: (signature) => Object.hasOwn(get().savedSignatures, signature),
  unmarkSavedById: (id) =>
    set(({ savedSignatures }) => ({
      savedSignatures: Object.fromEntries(
        Object.entries(savedSignatures).filter(([, entry]) => entry.id !== id),
      ),
    })),
  replaceSavedSignature: (id, newSignature) =>
    set(({ savedSignatures }) => ({
      savedSignatures: {
        ...Object.fromEntries(
          Object.entries(savedSignatures).filter(([, entry]) => entry.id !== id),
        ),
        [newSignature]: { id },
      },
    })),
}));
