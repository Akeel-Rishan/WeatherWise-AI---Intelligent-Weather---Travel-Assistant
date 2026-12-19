import { create } from 'zustand';

type HistoryUiState = {
  savedSignatures: Record<string, { id: string }>;
  markSaved: (signature: string, id: string) => void;
  isSaved: (signature: string) => boolean;
};

// Session-only UI state. The future saved-records list reads from the API.
export const useHistoryUiStore = create<HistoryUiState>((set, get) => ({
  savedSignatures: {},
  markSaved: (signature, id) =>
    set(({ savedSignatures }) => ({
      savedSignatures: { ...savedSignatures, [signature]: { id } },
    })),
  isSaved: (signature) => Object.hasOwn(get().savedSignatures, signature),
}));
