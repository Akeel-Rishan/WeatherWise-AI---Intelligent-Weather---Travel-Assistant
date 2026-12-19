export const queryKeys = {
  backendHealth: ['backend-health'],
  locations: {
    search: (query: string) => ['locations', 'search', query] as const,
    submitted: (query: string) => ['locations', 'submitted', query] as const,
  },
} as const;
